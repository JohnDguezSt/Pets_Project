import { type Crop, cropRect } from "./crop";

/** Lado mayor de la foto que se abre en el editor o se envía sin editar. */
const MAX_SIDE = 2048;
/** Por debajo del límite de las Server Actions (4 MB) con margen. */
const MAX_BYTES = 3 * 1024 * 1024;

/** Foto abierta en el editor: un lienzo ya orientado y reducido, y su URL para mostrarla. */
export type EditablePhoto = { canvas: HTMLCanvasElement; url: string; width: number; height: number };

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** JPEG por debajo del límite, bajando la calidad si hace falta. */
export async function encode(canvas: HTMLCanvasElement): Promise<Blob | null> {
  for (const quality of [0.9, 0.8, 0.65]) {
    const blob = await toBlob(canvas, quality);
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  return null;
}

async function withUrl(canvas: HTMLCanvasElement): Promise<EditablePhoto | null> {
  const blob = await toBlob(canvas, 0.92);
  if (!blob) return null;
  return { canvas, url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
}

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext("2d") };
}

/**
 * Abre la foto para el editor, respetando la orientación de la cámara y
 * reducida a 2048 px. Devuelve null si el navegador no sabe leerla (p. ej.
 * HEIC en algunos equipos): entonces se envía sin editar.
 */
export async function openPhoto(file: Blob): Promise<EditablePhoto | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const { canvas, context } = newCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  if (!context) {
    bitmap.close();
    return null;
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return withUrl(canvas);
}

/** Gira la foto 90° a la derecha. */
export async function rotatePhoto(photo: EditablePhoto): Promise<EditablePhoto | null> {
  const { canvas, context } = newCanvas(photo.height, photo.width);
  if (!context) return null;
  context.translate(canvas.width, 0);
  context.rotate(Math.PI / 2);
  context.drawImage(photo.canvas, 0, 0);
  return withUrl(canvas);
}

/**
 * Prepara el envío: la foto completa ya orientada (el servidor guarda una
 * copia para volver a encuadrarla) y el cuadrado elegido, «left,top,size» en
 * sus píxeles. El servidor recorta y quita los metadatos siempre.
 */
export async function prepareUpload(photo: EditablePhoto, crop: Crop): Promise<{ blob: Blob; crop: string } | null> {
  const blob = await encode(photo.canvas);
  if (!blob) return null;
  const { sx, sy, size } = cropRect(photo, crop);
  const side = Math.max(1, Math.round(size));
  return { blob, crop: [Math.round(sx), Math.round(sy), side].join(",") };
}

/** Lado de la vista previa del recorte en el formulario. */
const PREVIEW_SIDE = 960;

/** Vista previa (URL blob:) del cuadrado elegido; el recorte que se guarda lo hace el servidor. */
export async function cropPreview(photo: EditablePhoto, crop: Crop): Promise<string | null> {
  const { sx, sy, size } = cropRect(photo, crop);
  const side = Math.min(PREVIEW_SIDE, Math.max(1, Math.round(size)));
  const { canvas, context } = newCanvas(side, side);
  if (!context) return null;
  context.drawImage(photo.canvas, sx, sy, size, size, 0, 0, side, side);
  return (await withUrl(canvas))?.url ?? null;
}

/**
 * Reduce la foto en el navegador antes de enviarla cuando no se pudo abrir en
 * el editor: menos datos móviles y por debajo del límite de Vercel. Si el
 * navegador no sabe leerla, envía el archivo original y el servidor decide.
 */
export async function reducePhoto(file: File): Promise<Blob> {
  const photo = await openPhoto(file);
  if (!photo) return file;
  URL.revokeObjectURL(photo.url);
  return (await encode(photo.canvas)) ?? file;
}
