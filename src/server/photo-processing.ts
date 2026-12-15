import sharp from "sharp";

/** Tamaños guardados de cada foto. */
export const PHOTO_SIZES = {
  grande: { width: 1200, height: 1200, fit: "inside" as const, quality: 80 },
  miniatura: { width: 320, height: 320, fit: "cover" as const, quality: 75 },
};

export type PhotoSize = keyof typeof PHOTO_SIZES;

/** Lo que el servidor acepta del navegador (ya reducido), antes de procesar. */
export const PHOTO_MAX_BYTES = 3.5 * 1024 * 1024;
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);
/** Evita imágenes «bomba» (dimensiones enormes en pocos bytes). */
const MAX_INPUT_PIXELS = 50_000_000;

export type ProcessedPhoto = Record<PhotoSize, Buffer>;
export type PhotoProblem = "empty" | "tooLarge" | "format";

/**
 * Convierte la foto recibida en WebP sin metadatos.
 *
 * sharp no copia EXIF, ICC ni XMP a la salida salvo que se pida con
 * keepMetadata/withMetadata: así se eliminan ubicación GPS, cámara y fecha.
 * `rotate()` sin argumentos aplica la orientación EXIF antes de descartarla,
 * para que la foto no quede de lado. El formato se comprueba leyendo la
 * imagen, sin fiarse del tipo que declara el navegador.
 */
export async function processPhoto(input: Buffer): Promise<ProcessedPhoto | PhotoProblem> {
  if (input.length === 0) return "empty";
  if (input.length > PHOTO_MAX_BYTES) return "tooLarge";

  let format: string | undefined;
  try {
    ({ format } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata());
  } catch {
    return "format";
  }
  if (!format || !ACCEPTED_FORMATS.has(format)) return "format";

  const render = (size: PhotoSize) => {
    const { width, height, fit, quality } = PHOTO_SIZES[size];
    return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error", animated: false })
      .rotate()
      .resize({ width, height, fit, withoutEnlargement: fit === "inside" })
      .webp({ quality })
      .toBuffer();
  };

  try {
    const [grande, miniatura] = await Promise.all([render("grande"), render("miniatura")]);
    return { grande, miniatura };
  } catch {
    return "format";
  }
}
