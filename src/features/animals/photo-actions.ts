"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { MAX_MILESTONE_PHOTOS, parseMilestone } from "@/domain/celebrations/celebrations";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import {
  addPhotoRow,
  deletePhotoRow,
  type NewPhoto,
  type PhotoSaved,
  setMainPhoto,
  setPhotoCoverRow,
  setPhotoDateRow,
  setPhotoMilestoneRow,
} from "@/server/gallery";
import { parsePhotoCrop, processPhoto } from "@/server/photo-processing";
import { removePhotoFiles, uploadPhoto } from "@/server/photos";

const t = getMessages().animalPhoto;

export type PhotoFormState = {
  status: "idle" | "error";
  message?: string;
  /** Error del campo de archivo. */
  fieldError?: string;
};

/**
 * Qué se hace con la foto nueva: `register` (paso 4 del alta), `main` (queda
 * como principal), `gallery` (se agrega, con su festejo si lo hay).
 */
export type PhotoTarget = {
  mode: "register" | "main" | "gallery";
  /** Festejo al que pertenece («birthday-3»). */
  milestone?: string;
  /** Foto que se ve en la pantalla: la que se reemplaza al reencuadrar. */
  current?: string;
};

const fail = (message: string, fieldError?: string): PhotoFormState => ({ status: "error", message, fieldError });

const profile = (animalId: string) => `/mis-mascotas/${encodeURIComponent(animalId)}`;

/** Primera fecha que acepta la base. */
const FIRST_DAY = "1900-01-01";

/** Día en que se tomó, ya validado: una fecha imposible o futura (cámara mal puesta) no cuenta. */
async function takenOnOf(value: unknown): Promise<string | null> {
  const date = typeof value === "string" ? parseCivilDate(value) : null;
  const user = date ? await getCurrentUser() : null;
  if (!date || !user) return null;
  const iso = toIsoDate(date);
  return iso >= FIRST_DAY && iso <= toIsoDate(todayIn(await getMyTimeZone(user.id))) ? iso : null;
}

/** Animal que la persona puede editar, o null. */
async function editableAnimal(animalId: string) {
  if (!(await getCurrentUser())) return null;
  const animal = await getMyAnimal(animalId);
  return animal?.canKeep ? animal : null;
}

/**
 * Procesa la foto (sin metadatos, WebP; original y el recorte elegido en dos
 * tamaños), la sube con la sesión de la persona y la registra en la galería.
 * Devuelve el identificador de la foto o el error que ve la persona.
 */
async function storePhoto(animalId: string, formData: FormData, options: NewPhoto): Promise<string | PhotoFormState> {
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

/** Pantalla de foto: agrega una foto a la galería o reencuadra la que se está viendo. */
export async function uploadAnimalPhoto(
  animalId: string,
  target: PhotoTarget,
  _prev: PhotoFormState,
  formData: FormData,
): Promise<PhotoFormState> {
  const animal = await editableAnimal(animalId);
  if (!animal) return fail(t.errors.notAllowed);

  const reframing = formData.get("reframe") === "1" && z.uuid().safeParse(target.current).success;
  const stored = await storePhoto(
    animal.id,
    formData,
    reframing
      ? { replaces: target.current }
      : {
          milestone: parseMilestone(target.milestone),
          takenOn: await takenOnOf(formData.get("takenOn")),
          main: target.mode !== "gallery",
        },
  );
  if (typeof stored !== "string") return stored;

  revalidatePath("/", "layout");
  if (target.mode === "register") redirect(`${profile(animal.id)}/listo`);
  redirect(
    target.mode === "gallery"
      ? `${profile(animal.id)}?vista=fotos&foto=${stored}&aviso=foto`
      : `${profile(animal.id)}?foto=${stored}&aviso=foto`,
  );
}

export type GalleryPhotoResult = { ok: true; photoId: string } | { ok: false; message: string };

/**
 * Agrega una de varias fotos elegidas a la vez. No refresca la página: eso lo
 * hace showAddedPhotos() al terminar todas.
 */
export async function addGalleryPhoto(
  animalId: string,
  milestone: string | null,
  formData: FormData,
): Promise<GalleryPhotoResult> {
  const animal = await editableAnimal(animalId);
  const event = parseMilestone(milestone);
  if (!animal || (milestone !== null && !event)) return { ok: false, message: t.errors.notAllowed };
  const stored = await storePhoto(animal.id, formData, {
    milestone: event,
    takenOn: await takenOnOf(formData.get("takenOn")),
  });
  return typeof stored === "string"
    ? { ok: true, photoId: stored }
    : { ok: false, message: stored.message ?? t.errors.unexpected };
}

/** Vuelve a leer las pantallas después de agregar varias fotos. */
export async function showAddedPhotos(): Promise<void> {
  if (await getCurrentUser()) revalidatePath("/", "layout");
}

/** Primero de la galería y luego sus archivos. Devuelve el error que ve la persona, o null. */
async function deletePhoto(animalId: string, photoId: string): Promise<string | null> {
  const animal = await editableAnimal(animalId);
  if (!animal || !z.uuid().safeParse(photoId).success) return t.errors.notAllowed;
  if (!(await deletePhotoRow(animal.id, photoId))) return t.errors.unexpected;
  await removePhotoFiles(`${animal.id}/${photoId}`);
  revalidatePath("/", "layout");
  return null;
}

/** «Eliminar» en la foto en grande: se queda en la galería. */
export async function deleteGalleryPhoto(animalId: string, photoId: string): Promise<boolean> {
  return (await deletePhoto(animalId, photoId)) === null;
}

/** «Quitar foto» en la pantalla de foto. */
export async function removeAnimalPhoto(animalId: string, photoId: string): Promise<PhotoFormState> {
  const error = await deletePhoto(animalId, photoId);
  if (error) return fail(error);
  redirect(`${profile(animalId)}?aviso=sin-foto`);
}

/** «Usar como principal» en el carrusel del perfil. */
export async function chooseMainPhoto(animalId: string, photoId: string): Promise<boolean> {
  const animal = await editableAnimal(animalId);
  if (!animal || !z.uuid().safeParse(photoId).success) return false;
  const saved = await setMainPhoto(animal.id, photoId);
  if (saved) revalidatePath("/", "layout");
  return saved;
}

/** «Cambiar fecha» en la foto en grande. */
export async function changePhotoDate(animalId: string, photoId: string, takenOn: string): Promise<boolean> {
  const [animal, date] = await Promise.all([editableAnimal(animalId), takenOnOf(takenOn)]);
  if (!animal || !date || !z.uuid().safeParse(photoId).success) return false;
  const saved = await setPhotoDateRow(animal.id, photoId, date);
  if (saved) revalidatePath("/", "layout");
  return saved;
}

/** Pone una foto de la galería en un festejo («birthday-2»); con null, la quita de él sin borrarla. */
export async function assignPhoto(animalId: string, photoId: string, slug: string | null): Promise<PhotoSaved> {
  const animal = await editableAnimal(animalId);
  const milestone = parseMilestone(slug);
  if (!animal || (slug !== null && !milestone) || !z.uuid().safeParse(photoId).success) return "failed";
  const result = await setPhotoMilestoneRow(animal.id, photoId, milestone);
  if (result === "saved") revalidatePath("/", "layout");
  return result;
}

/** «Usar de portada» en las fotos de un festejo. */
export async function chooseCoverPhoto(animalId: string, photoId: string): Promise<PhotoSaved> {
  const animal = await editableAnimal(animalId);
  if (!animal || !z.uuid().safeParse(photoId).success) return "failed";
  if (!(await setPhotoCoverRow(animal.id, photoId))) return "failed";
  revalidatePath("/", "layout");
  return "saved";
}

export type CelebrationResult = { ok: true; photoId: string } | { ok: false; message: string };

/** Guarda la foto de la celebración con su festejo y el día en que se tomó (hoy, si no lo trae). */
export async function saveCelebrationPhoto(
  animalId: string,
  milestoneSlug: string,
  formData: FormData,
): Promise<CelebrationResult> {
  const user = await getCurrentUser();
  const animal = await editableAnimal(animalId);
  const milestone = parseMilestone(milestoneSlug);
  if (!user || !animal || !milestone) return { ok: false, message: t.errors.notAllowed };

  const stored = await storePhoto(animal.id, formData, {
    milestone,
    takenOn: (await takenOnOf(formData.get("takenOn"))) ?? toIsoDate(todayIn(await getMyTimeZone(user.id))),
    main: formData.get("main") === "1",
  });
  if (typeof stored !== "string") return { ok: false, message: stored.message ?? t.errors.unexpected };
  revalidatePath("/", "layout");
  return { ok: true, photoId: stored };
}
