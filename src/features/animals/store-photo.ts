import "server-only";

import { parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { MAX_MILESTONE_PHOTOS } from "@/domain/celebrations/celebrations";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { addPhotoRow, type NewPhoto } from "@/server/gallery";
import { parsePhotoCrop, processPhoto } from "@/server/photo-processing";
import { removePhotoFiles, uploadPhoto } from "@/server/photos";

const t = getMessages().animalPhoto;

export type PhotoFormState = {
  status: "idle" | "error";
  message?: string;
  /** Error del campo de archivo. */
  fieldError?: string;
};

export const fail = (message: string, fieldError?: string): PhotoFormState => ({ status: "error", message, fieldError });

/** Primera fecha que acepta la base. */
const FIRST_DAY = "1900-01-01";

/** Día en que se tomó, ya validado: una fecha imposible o futura (cámara mal puesta) no cuenta. */
export async function takenOnOf(value: unknown): Promise<string | null> {
  const date = typeof value === "string" ? parseCivilDate(value) : null;
  const user = date ? await getCurrentUser() : null;
  if (!date || !user) return null;
  const iso = toIsoDate(date);
  return iso >= FIRST_DAY && iso <= toIsoDate(todayIn(await getMyTimeZone(user.id))) ? iso : null;
}

/**
 * Procesa la foto (sin metadatos, WebP; original y el recorte elegido en dos
 * tamaños), la sube con la sesión de la persona y la registra en la galería.
 * Devuelve el identificador de la foto o el error que ve la persona.
 */
export async function storePhoto(animalId: string, formData: FormData, options: NewPhoto): Promise<string | PhotoFormState> {
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return fail(t.errors.required, t.errors.required);

  const processed = await processPhoto(Buffer.from(await file.arrayBuffer()), parsePhotoCrop(formData.get("crop")));
  if (processed === "empty") return fail(t.errors.required, t.errors.required);
  if (processed === "tooLarge") return fail(t.errors.tooLarge, t.errors.tooLarge);
  if (processed === "format") return fail(t.errors.format, t.errors.format);

  const photoPath = await uploadPhoto(animalId, processed);
  if (!photoPath) return fail(t.errors.unexpected);
  const added = await addPhotoRow(photoPath, options);
  if (added !== "saved") {
    await removePhotoFiles(photoPath);
    return fail(added === "full" ? getMessages().gallery.eventFull(MAX_MILESTONE_PHOTOS) : t.errors.unexpected);
  }
  // Al reencuadrar, los archivos anteriores se borran al final, para no quedarse sin foto si algo falla.
  if (options.replaces) await removePhotoFiles(`${animalId}/${options.replaces}`);
  return photoPath.split("/")[1]!;
}
