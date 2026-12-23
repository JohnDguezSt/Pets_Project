import "server-only";
import { randomUUID } from "node:crypto";
import type { ProcessedPhoto, PhotoSize } from "./photo-processing";
import { createSupabaseServerClient } from "./supabase";

export const PHOTO_BUCKET = "animal-photos";
/** Vida de los enlaces firmados: lo justo para ver la página. */
const SIGNED_URL_SECONDS = 60 * 60;

const objectPath = (photoPath: string, size: PhotoSize) => `${photoPath}/${size}.webp`;

/**
 * Sube los tres archivos (grande, miniatura y original) con la sesión de la persona; las políticas del bucket
 * exigen que sea tutora del animal. Devuelve la carpeta nueva
 * ("<animal_id>/<foto_id>") o null si Storage la rechazó.
 */
export async function uploadPhoto(animalId: string, photo: ProcessedPhoto): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const photoPath = `${animalId}/${randomUUID()}`;
  const results = await Promise.all(
    (Object.keys(photo) as PhotoSize[]).map((size) =>
      supabase.storage
        .from(PHOTO_BUCKET)
        .upload(objectPath(photoPath, size), photo[size], { contentType: "image/webp", upsert: false }),
    ),
  );
  if (results.some((r) => r.error)) {
    await removePhotoFiles(photoPath);
    return null;
  }
  return photoPath;
}

/** Borra los archivos de una foto. Si falla, quedan huérfanos pero privados. */
export async function removePhotoFiles(photoPath: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.storage
    .from(PHOTO_BUCKET)
    .remove([objectPath(photoPath, "grande"), objectPath(photoPath, "miniatura"), objectPath(photoPath, "original")]);
}

/** Dirección fija de una foto en la app (ver src/app/fotos). */
export function photoUrl(photoPath: string, size: PhotoSize): string {
  return `/fotos/${photoPath}/${size}.webp`;
}

/** Bytes de una foto, con la sesión de la persona (políticas del bucket); null si no puede verla o no existe. */
export async function downloadPhoto(photoPath: string, size: PhotoSize, bucket = PHOTO_BUCKET): Promise<Blob | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(bucket).download(objectPath(photoPath, size));
  return error ? null : data;
}

/**
 * Enlaces temporales para mostrar fotos. Solo se firman las que la persona
 * puede ver (política de lectura del bucket); las demás quedan fuera.
 */
export async function signedPhotoUrls(photoPaths: string[], size: PhotoSize): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (photoPaths.length === 0) return urls;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(photoPaths.map((p) => objectPath(p, size)), SIGNED_URL_SECONDS);
  data?.forEach((item, index) => {
    if (item.signedUrl && !item.error) urls.set(photoPaths[index]!, item.signedUrl);
  });
  return urls;
}

/** Respuesta de las rutas /fotos: la imagen con caché solo en el navegador de la persona, o 404. */
export function photoResponse(bytes: Blob | null): Response {
  if (!bytes) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/webp",
      // Nunca en un caché compartido.
      "Cache-Control": "private, max-age=2592000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
