"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { AVOID_ITEMS, AVOID_MAX, FOOD_KINDS, FOOD_MAX, PORTION_MAX, REASON_MAX } from "@/domain/feeding/feeding";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { listFeeding, markMealRows, restorePlateRow, savePlateRow, voidPlateRow } from "@/server/feeding";

const t = getMessages().feeding.errors;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const input = z.object({
  animalId: z.uuid(),
  kinds: z.array(z.enum(FOOD_KINDS)).min(1).max(FOOD_KINDS.length),
  food: z.string().trim().min(1).max(FOOD_MAX),
  portion: z.string().trim().max(PORTION_MAX),
  times: z.array(time).max(8),
  byVet: z.boolean(),
  avoid: z.array(z.string().trim().min(1).max(AVOID_MAX)).max(AVOID_ITEMS),
  remind: z.boolean(),
  /** Cambió de alimento: desde cuándo y por qué. Sin él, se corrige lo que ya estaba. */
  change: z.object({ from: z.iso.date(), reason: z.string().trim().max(REASON_MAX) }).nullable(),
});
export type PlateDraft = z.input<typeof input>;

function refresh() {
  revalidatePath("/mis-mascotas", "layout");
  // Sus comidas pueden estar en los recordatorios.
  revalidatePath("/agenda");
  revalidatePath("/");
}

/** Guarda su plato. null si salió bien, o el mensaje de error. La base exige ser su tutor. */
export async function savePlate(value: PlateDraft): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return t.session;
  const parsed = input.safeParse(value);
  if (!parsed.success) return t.failed;
  const { animalId, change, portion, ...plate } = parsed.data;
  const plans = await listFeeding(animalId);
  const current = plans.find((plan) => !plan.endedOn);
  if (change) {
    if (change.from > toIsoDate(todayIn(await getMyTimeZone(user.id)))) return t.future;
    const first = [current?.startedOn, ...plans.map((plan) => plan.endedOn)].reduce((a, b) => ((b ?? "") > (a ?? "") ? b : a), null);
    if (first && change.from < first) return t.tooEarly;
  }
  const saved = await savePlateRow(
    animalId,
    {
      ...plate,
      portion: portion || null,
      remind: plate.remind && plate.times.length > 0,
      ...(change && current ? { startedOn: change.from, reason: change.reason || null } : {}),
    },
    { change: Boolean(change && current) },
  );
  if (!saved) return t.failed;
  refresh();
  return null;
}

/** Quita un alimento, el actual o uno anterior. */
export async function removePlate(id: string): Promise<string | null> {
  if (!z.uuid().safeParse(id).success || !(await voidPlateRow(id))) return t.failed;
  refresh();
  return null;
}

/** «Deshacer», al quitar lo que come ahora. */
export async function restorePlate(animalId: string, id: string): Promise<string | null> {
  if (!z.uuid().safeParse(animalId).success || !z.uuid().safeParse(id).success || !(await restorePlateRow(animalId, id))) return t.failed;
  refresh();
  return null;
}

/** Marca una comida de hoy como dada, o le quita la marca. */
export async function markMeal(planId: string, at: string, done: boolean): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return t.session;
  if (!z.uuid().safeParse(planId).success || !time.safeParse(at).success) return t.failed;
  const today = toIsoDate(todayIn(await getMyTimeZone(user.id)));
  if (!(await markMealRows([planId], today, at, done))) return t.failed;
  refresh();
  return null;
}
