import { DOCUMENT_BUCKET } from "@/server/documents";
import type { StoredFile } from "@/server/copy";
import { PHOTO_BUCKET } from "@/server/photos";

/** Lo que pesará cada parte de la copia: la foto completa (o la grande, si no la hay) y las hojas, sin miniaturas. */
export function copySizes(files: readonly StoredFile[]): { photos: number; documents: number } {
  const photos = new Map<string, number>();
  let documents = 0;
  for (const { bucket, path, bytes } of files) {
    const cut = path.lastIndexOf("/");
    const file = path.slice(cut + 1);
    if (file === "miniatura.webp") continue;
    if (bucket === DOCUMENT_BUCKET) documents += bytes;
    else if (bucket === PHOTO_BUCKET && (file === "original.webp" || !photos.has(path.slice(0, cut)))) {
      photos.set(path.slice(0, cut), bytes);
    }
  }
  return { photos: [...photos.values()].reduce((total, bytes) => total + bytes, 0), documents };
}
