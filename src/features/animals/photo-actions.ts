"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { parseMilestone } from "@/domain/celebrations/celebrations";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import {
  deletePhotoRow,
  type PhotoSaved,
  setMainPhoto,
  setPhotoCoverRow,
  setPhotoDateRow,
  setPhotoMilestoneRow,
} from "@/server/gallery";
import { removePhotoFiles } from "@/server/photos";
import { storePhoto, takenOnOf } from "./store-photo";

const t = getMessages().animalPhoto;

/** Animal que la persona puede editar, o null. */
async function editableAnimal(animalId: string) {
  if (!(await getCurrentUser())) return null;
  const animal = await getMyAnimal(animalId);
  return animal?.canKeep ? animal : null;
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

/** Una foto encuadrada en su ventana: se agrega a la galería (con su festejo, si lo hay) o reemplaza a la que se reencuadró. */
export async function savePhoto(
  animalId: string,
  { milestone, replaces }: { milestone?: string; replaces?: string },
  formData: FormData,
): Promise<GalleryPhotoResult> {
  const animal = await editableAnimal(animalId);
  const event = parseMilestone(milestone);
  if (!animal || (milestone && !event) || (replaces && !z.uuid().safeParse(replaces).success)) return { ok: false, message: t.errors.notAllowed };
  const stored = await storePhoto(
    animal.id,
    formData,
    replaces ? { replaces } : { milestone: event, takenOn: await takenOnOf(formData.get("takenOn")) },
  );
  if (typeof stored !== "string") return { ok: false, message: stored.message ?? t.errors.unexpected };
  revalidatePath("/", "layout");
  return { ok: true, photoId: stored };
}

/** Vuelve a leer las pantallas después de agregar varias fotos. */
export async function showAddedPhotos(): Promise<void> {
  if (await getCurrentUser()) revalidatePath("/", "layout");
}

/** «Eliminar» en la foto en grande: primero de la galería y luego sus archivos. */
export async function deleteGalleryPhoto(animalId: string, photoId: string): Promise<boolean> {
  const animal = await editableAnimal(animalId);
  if (!animal || !z.uuid().safeParse(photoId).success || !(await deletePhotoRow(animal.id, photoId))) return false;
  await removePhotoFiles(`${animal.id}/${photoId}`);
  revalidatePath("/", "layout");
  return true;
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
