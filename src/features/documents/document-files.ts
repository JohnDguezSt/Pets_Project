/** «Receta de amoxicilina» → «receta-de-amoxicilina». */
export const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "documento";

async function bytesOf(src: string): Promise<Blob> {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`No se pudo descargar: ${response.status}`);
  return response.blob();
}

/** Cualquier lector de PDF abre JPEG; WebP no. */
async function asJpeg(image: Blob): Promise<ArrayBuffer> {
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  bitmap.close();
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  canvas.width = canvas.height = 0;
  if (!jpeg) throw new Error("No se pudo convertir la hoja");
  return jpeg.arrayBuffer();
}

/** Lo que hace falta de un documento para armar sus archivos. */
type Printable = { title: string; sheets: readonly { isPdf: boolean; src: string }[] };

/** Lado mayor de una hoja en puntos: carta (11 pulgadas). */
const PAGE_SIDE = 792;

/**
 * Lo que se envía o descarga: las fotos juntas en un solo PDF, que se abre e
 * imprime en cualquier parte, y cada PDF tal como se guardó.
 */
export async function documentFiles(item: Printable, petName: string): Promise<File[]> {
  const base = `${slug(item.title)}-${slug(petName)}`;
  const photos = item.sheets.filter((sheet) => !sheet.isPdf);
  const pdfs = item.sheets.filter((sheet) => sheet.isPdf);
  const parts: Blob[] = [];
  if (photos.length > 0) {
    const { PDFDocument } = await import("@cantoo/pdf-lib");
    const pdf = await PDFDocument.create({ updateMetadata: false });
    for (const photo of photos) {
      const image = await pdf.embedJpg(await asJpeg(await bytesOf(photo.src)));
      const scale = PAGE_SIDE / Math.max(image.width, image.height);
      const size = { width: image.width * scale, height: image.height * scale };
      pdf.addPage([size.width, size.height]).drawImage(image, { x: 0, y: 0, ...size });
    }
    parts.push(new Blob([await pdf.save()], { type: "application/pdf" }));
  }
  for (const sheet of pdfs) parts.push(await bytesOf(sheet.src));
  return parts.map(
    (part, index) => new File([part], `${base}${parts.length > 1 ? `-${index + 1}` : ""}.pdf`, { type: "application/pdf" }),
  );
}

export function download(files: readonly File[]) {
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    // El navegador ya tomó el archivo; se suelta la memoria un poco después.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

/** Si este navegador puede pasar un PDF a otra app. */
export function canSend(): boolean {
  return Boolean(navigator.canShare?.({ files: [new File([""], "documento.pdf", { type: "application/pdf" })] }));
}
