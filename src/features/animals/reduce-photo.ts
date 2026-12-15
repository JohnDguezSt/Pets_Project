/** Lado mayor de la foto que se envía al servidor. */
const MAX_SIDE = 2048;
/** Por debajo del límite de las Server Actions (4 MB) con margen. */
const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Reduce la foto en el navegador antes de enviarla: menos datos móviles y
 * por debajo del límite de Vercel. Respeta la orientación de la cámara.
 * Si el navegador no sabe leerla (p. ej. HEIC en algunos equipos), envía el
 * archivo original y el servidor decide; los metadatos se quitan allí siempre.
 */
export async function reducePhoto(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.9, 0.8, 0.65]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  return file;
}
