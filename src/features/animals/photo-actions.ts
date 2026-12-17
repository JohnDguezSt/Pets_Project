"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { parsePhotoCrop, processPhoto } from "@/server/photo-processing";
import { removePhotoFiles, uploadPhoto } from "@/server/photos";
import { createSupabaseServerClient } from "@/server/supabase";

const t = getMessages().animalPhoto;

export type PhotoFormState = {
  status: "idle" | "error";
  message?: string;
  /** Error del campo de archivo. */
  fieldError?: string;
};

const fail = (message: string, fieldError?: string): PhotoFormState => ({ status: "error", message, fieldError });

/** Animal que la persona puede editar, o null. */
async function editableAnimal(animalId: string) {
  if (!(await getCurrentUser())) return null;
  const animal = await getMyAnimal(animalId);
  return animal?.canEdit ? animal : null;
}

/** Guarda en photo_path; con la sesión, así que RLS decide. */
async function setPhotoPath(animalId: string, photoPath: string | null): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .update({ photo_path: photoPath })
    .eq("id", animalId)
    .select("id");
  return !error && data.length > 0;
}

/**
 * Procesa la foto (sin metadatos, WebP; original y el recorte elegido en dos tamaños), la sube con la sesión
 * de la persona y apunta el animal a ella. La foto anterior se borra después,
 * para no quedarse nunca sin foto si algo falla a medias.
 */
export async function uploadAnimalPhoto(
  animalId: string,
  /** Paso 4 del alta: al terminar va a «¡Listo!» en vez de al perfil. Solo cambia a dónde se redirige. */
  registering: boolean,
  _prev: PhotoFormState,
  formData: FormData,
): Promise<PhotoFormState> {
  const animal = await editableAnimal(animalId);
  if (!animal) return fail(t.errors.notAllowed);

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return fail(t.errors.required, t.errors.required);

  const processed = await processPhoto(Buffer.from(await file.arrayBuffer()), parsePhotoCrop(formData.get("crop")));
  if (processed === "empty") return fail(t.errors.required, t.errors.required);
  if (processed === "tooLarge") return fail(t.errors.tooLarge, t.errors.tooLarge);
  if (processed === "format") return fail(t.errors.format, t.errors.format);

  const photoPath = await uploadPhoto(animal.id, processed);
  if (!photoPath) return fail(t.errors.unexpected);

  if (!(await setPhotoPath(animal.id, photoPath))) {
    await removePhotoFiles(photoPath);
    return fail(t.errors.unexpected);
  }
  if (animal.photoPath) await removePhotoFiles(animal.photoPath);

  revalidatePath("/mis-mascotas", "layout");
  redirect(
    registering
      ? `/mis-mascotas/${encodeURIComponent(animal.id)}/listo`
      : `/mis-mascotas/${encodeURIComponent(animal.id)}?aviso=foto`,
  );
}

/** Quita la foto: primero del animal y luego sus archivos. */
export async function removeAnimalPhoto(animalId: string): Promise<PhotoFormState> {
  const animal = await editableAnimal(animalId);
  if (!animal) return fail(t.errors.notAllowed);

  if (animal.photoPath) {
    if (!(await setPhotoPath(animal.id, null))) return fail(t.errors.unexpected);
    await removePhotoFiles(animal.photoPath);
  }

  revalidatePath("/mis-mascotas", "layout");
  redirect(`/mis-mascotas/${encodeURIComponent(animal.id)}?aviso=sin-foto`);
}
