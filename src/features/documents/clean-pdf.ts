import type { PDFDict, PDFObject, PDFRef } from "@cantoo/pdf-lib";
import { stripJp2, stripJpeg } from "./image-metadata";

/**
 * - `clean`: sin datos ocultos y, si convenía, más ligero.
 * - `intact`: tiene firma o contraseña, o no se pudo leer; se guarda igual y
 *   conserva sus datos ocultos. La pantalla lo avisa.
 */
export type CleanPdf = { status: "clean"; blob: Blob; droppedAttachments: boolean } | { status: "intact"; blob: Blob };

/** Una página carta a unos 200 puntos por pulgada: se lee bien en pantalla y al imprimir. */
const MAX_IMAGE_SIDE = 2200;
const QUALITY = 0.72;
/** Por debajo de esto no vale la pena perder calidad. */
const LIGHT_ENOUGH = 500 * 1024;

const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });

/** Vuelve a guardar el JPEG más chico; null si no se puede o no ahorra al menos 20 %. */
async function shrink(jpeg: Uint8Array<ArrayBuffer>): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (jpeg.length < 60 * 1024) return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([jpeg], { type: "image/jpeg" }), { colorSpaceConversion: "none" });
  } catch {
    return null;
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (context) context.imageSmoothingQuality = "high";
  context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = context && (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY)));
  const size = { width: canvas.width, height: canvas.height };
  // Libera la memoria enseguida: un escaneo trae muchas páginas.
  canvas.width = canvas.height = 0;
  if (!blob || blob.size > jpeg.length * 0.8) return null;
  return { bytes: new Uint8Array(await blob.arrayBuffer()), ...size };
}

/**
 * Quita de un PDF lo que no se ve: autor, programa y XMP; los datos de las
 * imágenes (ubicación, cámara); archivos adjuntos y versiones anteriores que
 * quedaron dentro. Si pesa, reduce sus fotos. El texto no se toca. Todo ocurre
 * en el dispositivo, antes de subirlo.
 */
export async function cleanPdf(file: Blob): Promise<CleanPdf> {
  const source = new Uint8Array(await file.arrayBuffer());
  const intact: CleanPdf = { status: "intact", blob: pdfBlob(source) };
  try {
    return (await clean(source, source.length > LIGHT_ENOUGH)) ?? intact;
  } catch {
    // Con contraseña o dañado: mejor igual que perder el documento.
    return intact;
  }
}

async function clean(source: Uint8Array, reduce: boolean): Promise<CleanPdf | null> {
  // Pesa: solo se descarga al elegir un PDF.
  const { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, PDFString, PDFHexString } =
    await import("@cantoo/pdf-lib");
  // Si algo viene dañado, falla: es mejor guardarlo igual que perder una parte sin avisar.
  const pdf = await PDFDocument.load(source, { updateMetadata: false, preserveXFA: true, throwOnInvalidObject: true });
  const { context } = pdf;
  const name = (value: string) => PDFName.of(value);
  const is = (dict: PDFDict, key: string, value: string) => dict.lookup(name(key)) === name(value);

  // Cambiar un PDF firmado rompe la firma, y en un portafolio los adjuntos son el contenido.
  for (const [, object] of context.enumerateIndirectObjects()) {
    if (object instanceof PDFDict && (object.has(name("ByteRange")) || is(object, "Type", "Sig"))) return null;
  }
  if (pdf.catalog.has(name("Collection"))) return null;

  let droppedAttachments = false;
  const images: PDFRef[] = [];
  const masks = new Set<PDFRef>();
  const reached = new Set<PDFRef>();
  const pending: PDFObject[] = [];
  const visit = (object: PDFObject | undefined) => {
    if (!object) return;
    if (!(object instanceof PDFRef)) pending.push(object);
    else if (!reached.has(object)) {
      reached.add(object);
      const target = context.lookup(object);
      if (target instanceof PDFStream && is(target.dict, "Subtype", "Image")) images.push(object);
      if (target) pending.push(target);
    }
  };

  const cleanDict = (dict: PDFDict) => {
    dict.delete(name("Metadata"));
    dict.delete(name("PieceInfo"));
    // Archivo adjunto: la clave EF solo significa eso en una especificación de archivo.
    const named = [dict.get(name("F")), dict.get(name("UF"))].some((it) => it instanceof PDFString || it instanceof PDFHexString);
    if (dict.has(name("EF")) && (named || is(dict, "Type", "Filespec"))) {
      dict.delete(name("EF"));
      droppedAttachments = true;
    }
    if (is(dict, "Type", "Page")) {
      dict.delete(name("Thumb"));
      dict.delete(name("LastModified"));
      const notes = dict.lookup(name("Annots"));
      if (notes instanceof PDFArray) {
        for (let index = notes.size() - 1; index >= 0; index -= 1) {
          const note = notes.lookup(index);
          if (note instanceof PDFDict && is(note, "Subtype", "FileAttachment")) {
            notes.remove(index);
            droppedAttachments = true;
          }
        }
      }
    }
    for (const key of ["SMask", "Mask"]) {
      const mask = dict.get(name(key));
      if (mask instanceof PDFRef) masks.add(mask);
    }
  };

  const names = pdf.catalog.lookup(name("Names"));
  if (names instanceof PDFDict && names.has(name("EmbeddedFiles"))) {
    names.delete(name("EmbeddedFiles"));
    droppedAttachments = true;
  }

  visit(context.trailerInfo.Root);
  for (let object = pending.pop(); object; object = pending.pop()) {
    if (object instanceof PDFArray) object.asArray().forEach(visit);
    const dict = object instanceof PDFDict ? object : object instanceof PDFStream ? object.dict : null;
    if (!dict) continue;
    cleanDict(dict);
    dict.values().forEach(visit);
  }

  for (const ref of images) {
    const image = context.lookup(ref);
    if (!(image instanceof PDFRawStream)) continue;
    const filter = image.dict.lookup(name("Filter"));
    const filters = filter instanceof PDFArray ? filter.asArray().map((it) => context.lookup(it)) : [filter];
    const format = filters.at(-1);
    const isJpeg = format === name("DCTDecode") || format === name("DCT");
    if (!isJpeg && format !== name("JPXDecode")) continue;

    const dict = image.dict.clone(context);
    let raw = image.contents;
    if (filters.length > 1) {
      // El JPEG viene además comprimido o como texto: se abre hasta llegar a él.
      const outer = image.dict.clone(context);
      outer.set(name("Filter"), context.obj(filters.slice(0, -1) as PDFObject[]));
      const parameters = image.dict.lookup(name("DecodeParms"));
      if (parameters instanceof PDFArray) outer.set(name("DecodeParms"), context.obj(parameters.asArray().slice(0, -1)));
      raw = decodePDFRawStream(PDFRawStream.of(outer, image.contents)).decode();
      dict.set(name("Filter"), format!);
      dict.delete(name("DecodeParms"));
    }

    const stripped = isJpeg ? stripJpeg(raw) : stripJp2(raw);
    // No se sabe qué trae: el PDF se guarda igual y se avisa.
    if (!stripped) return null;
    let bytes: Uint8Array = stripped;
    if (isJpeg && reduce && !masks.has(ref) && canRedraw(dict)) {
      const smaller = await shrink(stripped);
      if (smaller) {
        bytes = smaller.bytes;
        dict.set(name("Width"), PDFNumber.of(smaller.width));
        dict.set(name("Height"), PDFNumber.of(smaller.height));
        // El lienzo siempre guarda en color, aunque la foto fuera gris.
        if (colorsOf(dict) === 1) dict.set(name("ColorSpace"), name("DeviceRGB"));
      }
    }
    dict.set(name("Length"), PDFNumber.of(bytes.length));
    context.assign(ref, PDFRawStream.of(dict, bytes));
  }

  // Lo que ya nada usa: adjuntos, datos y versiones anteriores.
  context.trailerInfo.Info = undefined;
  for (const [ref] of context.enumerateIndirectObjects()) if (!reached.has(ref)) context.delete(ref);

  const saved = await pdf.save({ useObjectStreams: true, updateFieldAppearances: false, addDefaultPage: false });
  return { status: "clean", blob: pdfBlob(saved), droppedAttachments };

  /** Componentes de color (1 gris, 3 color); null si es otro espacio (CMYK, índices, tintas). */
  function colorsOf(dict: PDFDict): 1 | 3 | null {
    const space = dict.lookup(name("ColorSpace"));
    const kind = space instanceof PDFArray ? space.lookup(0) : space;
    if (kind === name("DeviceRGB") || kind === name("CalRGB")) return 3;
    if (kind === name("DeviceGray") || kind === name("CalGray")) return 1;
    if (kind !== name("ICCBased") || !(space instanceof PDFArray)) return null;
    const profile = space.lookup(1);
    const channels = profile instanceof PDFStream ? profile.dict.lookup(name("N")) : null;
    const count = channels instanceof PDFNumber ? channels.asNumber() : 0;
    return count === 1 || count === 3 ? count : null;
  }

  /** Solo fotos normales: con colores especiales, volver a dibujarlas las cambiaría. */
  function canRedraw(dict: PDFDict): boolean {
    return (
      colorsOf(dict) !== null &&
      !dict.has(name("Decode")) &&
      !dict.has(name("DecodeParms")) &&
      !(dict.lookup(name("Mask")) instanceof PDFArray)
    );
  }
}
