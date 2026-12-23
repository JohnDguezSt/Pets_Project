import sharp from "sharp";

/** Tamaños guardados de cada foto. */
export const PHOTO_SIZES = {
  grande: { width: 1200, height: 1200, fit: "inside" as const, quality: 80 },
  miniatura: { width: 320, height: 320, fit: "cover" as const, quality: 75 },
  /** La foto completa, para volver a encuadrarla después. */
  original: { width: 2048, height: 2048, fit: "inside" as const, quality: 82 },
};

export type PhotoSize = keyof typeof PHOTO_SIZES;

/** Lo que el servidor acepta del navegador (ya reducido), antes de procesar. */
export const PHOTO_MAX_BYTES = 3.5 * 1024 * 1024;
/** Límite del bucket por archivo. */
const STORED_MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);
/** Evita imágenes «bomba» (dimensiones enormes en pocos bytes). */
const MAX_INPUT_PIXELS = 50_000_000;

export type ProcessedPhoto<S extends PhotoSize = PhotoSize> = Record<S, Buffer>;
export type PhotoProblem = "empty" | "tooLarge" | "format";
/** Cuadrado elegido en el editor, en píxeles de la foto ya orientada. */
export type PhotoCrop = { left: number; top: number; size: number };

/** Lee «left,top,size» del formulario; null si falta o no es válido. */
export function parsePhotoCrop(value: unknown): PhotoCrop | null {
  if (typeof value !== "string") return null;
  const parts = value.split(",").map(Number);
  if (parts.length !== 3 || !parts.every((n) => Number.isInteger(n) && n >= 0)) return null;
  const [left, top, size] = parts as [number, number, number];
  return size > 0 ? { left, top, size } : null;
}

/** Ajusta el cuadrado a la foto (los redondeos del navegador pueden salirse un píxel). */
function fitCrop(crop: PhotoCrop, width: number, height: number): PhotoCrop {
  const size = Math.min(crop.size, width, height);
  return { size, left: Math.min(crop.left, width - size), top: Math.min(crop.top, height - size) };
}

/**
 * Convierte la foto recibida en WebP sin metadatos: la original (para volver
 * a encuadrar) y, del cuadrado elegido en el editor, los tamaños grande y
 * miniatura. Sin recorte (navegador que no pudo abrir la foto) se usa la foto
 * entera, como antes del editor.
 *
 * sharp no copia EXIF, ICC ni XMP a la salida salvo que se pida con
 * keepMetadata/withMetadata: así se eliminan ubicación GPS, cámara y fecha.
 * `rotate()` sin argumentos aplica la orientación EXIF antes de descartarla,
 * para que la foto no quede de lado; el recorte se aplica después, sobre la
 * foto ya orientada, que es la que ve la persona. El formato se comprueba
 * leyendo la imagen, sin fiarse del tipo que declara el navegador.
 */
export async function processPhoto<S extends PhotoSize = PhotoSize>(
  input: Buffer,
  crop: PhotoCrop | null = null,
  /** Tamaños que se guardan; por defecto, todos. */
  sizes: readonly S[] = Object.keys(PHOTO_SIZES) as S[],
): Promise<ProcessedPhoto<S> | PhotoProblem> {
  if (input.length === 0) return "empty";
  if (input.length > PHOTO_MAX_BYTES) return "tooLarge";

  let format: string | undefined;
  let width = 0;
  let height = 0;
  try {
    const meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    format = meta.format;
    // Orientaciones 5–8 giran la foto 90°: ancho y alto se intercambian.
    const swap = (meta.orientation ?? 1) >= 5;
    width = (swap ? meta.height : meta.width) ?? 0;
    height = (swap ? meta.width : meta.height) ?? 0;
  } catch {
    return "format";
  }
  if (!format || !ACCEPTED_FORMATS.has(format) || width === 0 || height === 0) return "format";
  const square = crop ? fitCrop(crop, width, height) : null;

  const render = async (size: PhotoSize) => {
    const { width: w, height: h, fit, quality } = PHOTO_SIZES[size];
    let image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error", animated: false }).rotate();
    if (square && size !== "original") {
      // Se materializa el giro antes de recortar, para que el recorte use la foto orientada.
      const oriented = await image.raw().toBuffer({ resolveWithObject: true });
      image = sharp(oriented.data, { raw: oriented.info }).extract({
        left: square.left,
        top: square.top,
        width: square.size,
        height: square.size,
      });
    }
    for (const q of [quality, quality - 15]) {
      const buffer = await image
        .clone()
        .resize({ width: w, height: h, fit, withoutEnlargement: fit === "inside" })
        .webp({ quality: q })
        .toBuffer();
      if (buffer.length <= STORED_MAX_BYTES) return buffer;
    }
    throw new Error("tooLarge");
  };

  try {
    const rendered = await Promise.all(sizes.map(async (size) => [size, await render(size)] as const));
    return Object.fromEntries(rendered) as ProcessedPhoto<S>;
  } catch {
    return "format";
  }
}

/** Lado mayor de una hoja guardada: suficiente para leer la letra chica de una receta. */
const SHEET_SIDE = 2048;

export type ProcessedSheet = { "hoja.webp": Buffer; "miniatura.webp": Buffer };

/** Una hoja de un documento: WebP completo, sin metadatos (ver processPhoto), y su miniatura vertical. */
export async function processSheet(input: Buffer): Promise<ProcessedSheet | PhotoProblem> {
  if (input.length === 0) return "empty";
  if (input.length > PHOTO_MAX_BYTES) return "tooLarge";
  try {
    const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error", animated: false });
    if (!ACCEPTED_FORMATS.has((await image.metadata()).format ?? "")) return "format";
    const upright = image.rotate();
    const [sheet, thumbnail] = await Promise.all([
      upright
        .clone()
        .resize({ width: SHEET_SIDE, height: SHEET_SIDE, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
      upright.clone().resize({ width: 240, height: 320, fit: "cover", position: "top" }).webp({ quality: 75 }).toBuffer(),
    ]);
    return { "hoja.webp": sheet, "miniatura.webp": thumbnail };
  } catch {
    return "format";
  }
}
