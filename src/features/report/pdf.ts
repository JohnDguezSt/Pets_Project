import type { PDFFont } from "@cantoo/pdf-lib";
import { getMessages, locale } from "@/i18n";
import type { ReportData } from "./data";
import { type FontName, layoutReport, type Op, PAGE, type ReportOptions } from "./layout";

/*
 * La ficha se arma en el dispositivo con los datos de hoy y no se guarda en
 * ninguna parte. Las bibliotecas del PDF se descargan solo en esa pantalla.
 */

/** De los píxeles de la maqueta a los puntos del PDF (carta: 612 × 792). */
const POINTS = 0.75;

// Recortes de Quicksand y Bricolage Grotesque (licencia SIL OFL, en fonts/).
const files: Record<FontName, URL> = {
  text: new URL("./fonts/texto-600.ttf", import.meta.url),
  strong: new URL("./fonts/texto-700.ttf", import.meta.url),
  title: new URL("./fonts/titulo-700.ttf", import.meta.url),
  name: new URL("./fonts/titulo-800.ttf", import.meta.url),
};
const names = Object.keys(files) as FontName[];

/** Nombre con el que la vista previa usa la misma letra que el PDF. */
export const previewFont = (name: FontName) => `ficha-${name}`;

let fonts: Promise<Record<FontName, ArrayBuffer>> | null = null;

function loadFonts() {
  fonts ??= Promise.all(
    names.map(async (name) => {
      const response = await fetch(files[name]);
      if (!response.ok) throw new Error(`No se pudo leer la letra: ${response.status}`);
      const bytes = await response.arrayBuffer();
      document.fonts.add(await new FontFace(previewFont(name), bytes.slice(0)).load());
      return [name, bytes] as const;
    }),
  ).then((list) => Object.fromEntries(list) as Record<FontName, ArrayBuffer>);
  // Si falla, el siguiente intento vuelve a pedirlas.
  fonts.catch(() => {
    fonts = null;
  });
  return fonts;
}

/** La foto en un cuadrado con esquinas redondas sobre blanco: los lectores de PDF abren JPEG, no WebP. */
async function photoAsJpeg(url: string, radius: number): Promise<ArrayBuffer | null> {
  const response = await fetch(url).catch(() => null);
  if (!response?.ok) return null;
  const bitmap = await createImageBitmap(await response.blob()).catch(() => null);
  if (!bitmap) return null;
  const side = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white";
  context.fillRect(0, 0, side, side);
  context.beginPath();
  context.roundRect(0, 0, side, side, side * radius);
  context.clip();
  const crop = Math.min(bitmap.width, bitmap.height);
  context.drawImage(bitmap, (bitmap.width - crop) / 2, (bitmap.height - crop) / 2, crop, crop, 0, 0, side, side);
  bitmap.close();
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  canvas.width = canvas.height = 0;
  return jpeg ? jpeg.arrayBuffer() : null;
}

const boxPath = ({ width: w, height: h, radius: r }: { width: number; height: number; radius: number }) =>
  r === 0
    ? `M0 0H${w}V${h}H0Z`
    : `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;

export type Report = { file: File; pages: Op[][] };

export async function buildReport(data: ReportData, options: ReportOptions, fileName: string): Promise<Report> {
  const [{ PDFDocument, rgb }, fontkit, bytes] = await Promise.all([
    import("@cantoo/pdf-lib"),
    import("@cantoo/fontkit"),
    loadFonts(),
  ]);
  // Sin fecha, autor ni programa: solo el título.
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.registerFontkit(fontkit.default);
  pdf.setTitle(getMessages().report.pdf.fileTitle(data.name));
  pdf.setLanguage(locale);
  const embedded = {} as Record<FontName, PDFFont>;
  const known = {} as Record<FontName, Set<number>>;
  for (const name of names) {
    embedded[name] = await pdf.embedFont(bytes[name], { features: { liga: false } });
    known[name] = new Set(embedded[name].getCharacterSet());
  }
  /** Quita lo que la letra no puede dibujar (emojis, otros alfabetos): saldría como un cuadro vacío. */
  const clean = (text: string) =>
    Array.from(text.normalize("NFC").replace(/\s+/g, (space) => (space.includes("\n") ? "\n" : " ")))
      .filter((char) => char === "\n" || names.every((name) => known[name].has(char.codePointAt(0)!)))
      .join("")
      .replace(/ {2,}/g, " ")
      .trim();
  const pages = layoutReport(cleaned(data, clean), { ...options, owner: clean(options.owner) }, (text, font, size) =>
    embedded[font].widthOfTextAtSize(text, size),
  );

  const color = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255) as [number, number, number];
    return rgb(r, g, b);
  };
  for (const ops of pages) {
    const page = pdf.addPage([PAGE.width * POINTS, PAGE.height * POINTS]);
    const fromTop = (y: number) => (PAGE.height - y) * POINTS;
    for (const op of ops) {
      if (op.type === "text") {
        page.drawText(op.text, {
          x: op.x * POINTS,
          y: fromTop(op.y),
          size: op.size * POINTS,
          font: embedded[op.font],
          color: color(op.color),
        });
      } else if (op.type === "box") {
        page.drawSvgPath(boxPath(op), { x: op.x * POINTS, y: fromTop(op.y), scale: POINTS, color: color(op.color) });
      } else {
        const jpeg = data.photoUrl && (await photoAsJpeg(data.photoUrl, op.radius / op.size));
        const side = op.size * POINTS;
        const place = { x: op.x * POINTS, y: fromTop(op.y + op.size), width: side, height: side };
        if (jpeg) page.drawImage(await pdf.embedJpg(jpeg), place);
        else {
          page.drawSvgPath(boxPath({ width: op.size, height: op.size, radius: op.radius }), {
            x: place.x,
            y: fromTop(op.y),
            scale: POINTS,
            color: color(PHOTO_TONE),
          });
          const initial = clean(data.initial);
          const size = op.size * 0.55;
          page.drawText(initial, {
            x: (op.x + (op.size - embedded.name.widthOfTextAtSize(initial, size)) / 2) * POINTS,
            y: fromTop(op.y + op.size / 2 + size * 0.35),
            size: size * POINTS,
            font: embedded.name,
            color: color("#17172b"),
          });
        }
      }
    }
  }
  return { file: new File([await pdf.save()], fileName, { type: "application/pdf" }), pages };
}

/** Fondo de la inicial cuando no hay foto. */
export const PHOTO_TONE = "#ffe3b8";

function cleaned(data: ReportData, clean: (text: string) => string): ReportData {
  const optional = (text: string | null) => (text && clean(text)) || null;
  const rows = (list: string[][]) => list.map((row) => row.map(clean));
  return {
    ...data,
    name: clean(data.name) || getMessages().report.pdf.missing,
    kind: clean(data.kind),
    marks: optional(data.marks),
    conditions: data.conditions.map(({ title, lines }) => ({ title, lines: lines.map(clean) })),
    treatments: rows(data.treatments),
    vaccines: rows(data.vaccines),
    parasites: rows(data.parasites),
    notes: rows(data.notes),
  };
}
