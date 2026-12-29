"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { MOODS, NOTE_MAX, SIGNS } from "@/domain/diary/diary";
import { zonedToUtc } from "@/features/agenda/zoned";
import { localParts } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { getDiaryRow, saveDiaryRow, voidDiaryRow } from "@/server/diary";
import { deletePhotoRow } from "@/server/gallery";
import { parsePhotoCrop, processPhoto } from "@/server/photo-processing";
import { photoUrl, removePhotoFiles, uploadPhoto } from "@/server/photos";

const t = getMessages().diary;

/** Lo que manda la ventana; la foto, si hay, va en `photo` y `crop`. */
const input = z.object({
  animalId: z.uuid(),
  id: z.uuid().nullable(),
  mood: z.enum(MOODS).nullable(),
  signs: z.array(z.enum(SIGNS)).max(12),
  note: z.string().trim().max(NOTE_MAX),
  /** Solo si se eligió otro día. */
  day: z.iso.date().nullable(),
  dropPhoto: z.boolean(),
});
export type DiaryInput = z.input<typeof input>;
export type DiarySaved = { ok: true; id: string; photo: string | null } | { ok: false; message: string };

const failed = (message: string): DiarySaved => ({ ok: false, message });

/** Agrega o corrige una entrada del diario. La base exige ser su tutor. */
export async function saveDiary(value: DiaryInput, formData?: FormData): Promise<DiarySaved> {
  const parsed = input.safeParse(value);
  const user = await getCurrentUser();
  if (!user) return failed(t.errors.session);
  if (!parsed.success) return failed(t.errors.failed);
  const { animalId, id, mood, signs, note, day, dropPhoto } = parsed.data;

  const before = id ? await getDiaryRow(animalId, id) : null;
  if (id && !before) return failed(t.errors.gone);

  let occurredAt: string | undefined;
  if (day) {
    const timeZone = await getMyTimeZone(user.id);
    const today = toIsoDate(todayIn(timeZone));
    if (day > today) return failed(t.errors.future);
    // Hoy es ahora; otro día queda a la hora que ya tenía o a la de este momento.
    if (day !== today) occurredAt = zonedToUtc(day, localParts(before?.occurred_at ?? new Date(), timeZone).time, timeZone);
    else if (before) occurredAt = new Date().toISOString();
  }

  const kept = dropPhoto ? null : (before?.photo_id ?? null);
  let uploaded: string | null = null;
  const file = formData?.get("photo");
  if (file instanceof File && file.size > 0) {
    const errors = getMessages().animalPhoto.errors;
    const processed = await processPhoto(Buffer.from(await file.arrayBuffer()), parsePhotoCrop(formData!.get("crop")));
    if (typeof processed === "string") return failed({ empty: errors.required, tooLarge: errors.tooLarge, format: errors.format }[processed]);
    uploaded = await uploadPhoto(animalId, processed);
    if (!uploaded) return failed(errors.unexpected);
  }
  const photoId = uploaded?.split("/")[1] ?? kept;
  const saved = await saveDiaryRow(animalId, id, { occurredAt, mood, signs, note: note || null, photoId });
  if (!saved) {
    if (uploaded) await removePhotoFiles(uploaded);
    return failed(t.errors.failed);
  }
  // La que se quitó o se cambió se borra al final, para no quedarse sin foto si algo falla.
  const old = before?.photo_id;
  if (old && old !== photoId && (await deletePhotoRow(animalId, old))) await removePhotoFiles(`${animalId}/${old}`);
  revalidatePath("/mis-mascotas", "layout");
  return { ok: true, id: saved, photo: photoId && photoUrl(`${animalId}/${photoId}`, "grande") };
}

/** null si salió bien, o el mensaje de error. */
export async function removeDiary(id: string): Promise<string | null> {
  if (!z.uuid().safeParse(id).success || !(await voidDiaryRow(id))) return t.errors.failed;
  revalidatePath("/mis-mascotas", "layout");
  return null;
}

/** «Deshacer»: la vuelve a anotar tal como estaba. */
export async function restoreDiary(animalId: string, id: string): Promise<string | null> {
  if (!z.uuid().safeParse(animalId).success || !z.uuid().safeParse(id).success) return t.errors.failed;
  const row = await getDiaryRow(animalId, id);
  const { occurred_at: occurredAt, mood, signs, note, photo_id: photoId } = row ?? {};
  if (!occurredAt || !(await saveDiaryRow(animalId, null, { occurredAt, mood: mood ?? null, signs: signs ?? [], note: note ?? null, photoId: photoId ?? null })))
    return t.errors.failed;
  revalidatePath("/mis-mascotas", "layout");
  return null;
}
