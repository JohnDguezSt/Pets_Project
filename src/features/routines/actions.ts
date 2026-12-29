"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { mealOf } from "@/domain/feeding/feeding";
import { EVERY_MAX, type Moment, momentOf, nextDay, ROUTINE_KINDS, ROUTINE_NAME_MAX, ROUTINE_PETS_MAX, ROUTINE_UNITS, TIMES_MAX } from "@/domain/routines/routines";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { markMealRows } from "@/server/feeding";
import { getRemovedRoutine, markRoutineRow, saveRoutineRow, voidRoutineRow } from "@/server/routines";

const t = getMessages().routines.errors;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const input = z
  .object({
    id: z.uuid().nullable(),
    kind: z.enum(ROUTINE_KINDS),
    name: z.string().trim().max(ROUTINE_NAME_MAX).nullable(),
    animalIds: z.array(z.uuid()).min(1).max(ROUTINE_PETS_MAX),
    rhythm: z.discriminatedUnion("schedule", [
      z.object({ schedule: z.literal("daily") }),
      z.object({ schedule: z.literal("weekdays"), weekdays: z.array(z.int().min(1).max(7)).min(1).max(7) }),
      z.object({ schedule: z.literal("every"), count: z.int().min(1).max(EVERY_MAX), unit: z.enum(ROUTINE_UNITS) }),
    ]),
    startsOn: z.iso.date(),
    // Una por momento: mañana, tarde y noche.
    times: z.array(time).max(TIMES_MAX).refine((times) => new Set(times.map(mealOf)).size === times.length),
    remind: z.boolean(),
  })
  .refine(({ kind, name }) => kind !== "other" || name);
export type RoutineDraft = z.input<typeof input>;

function refresh() {
  revalidatePath("/agenda");
  revalidatePath("/mis-mascotas", "layout");
  revalidatePath("/");
}

const myToday = async (userId: string) => toIsoDate(todayIn(await getMyTimeZone(userId)));

/** Guarda una rutina. null si salió bien, o el mensaje de error. La base exige ser tutor de todas sus mascotas. */
export async function saveRoutine(value: RoutineDraft): Promise<string | null> {
  if (!(await getCurrentUser())) return t.session;
  const parsed = input.safeParse(value);
  if (!parsed.success) return t.failed;
  const { id, name, ...routine } = parsed.data;
  if (!(await saveRoutineRow(id, { ...routine, name: name || null }))) return t.failed;
  refresh();
  return null;
}

/** Marca que ya se hizo hoy, o uno de sus momentos, o le quita la marca. */
export async function markRoutine(id: string, done: boolean, moment: Moment = "day"): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return t.session;
  if (!z.uuid().safeParse(id).success || !(await markRoutineRow(id, await myToday(user.id), done, momentOf(moment)))) return t.failed;
  refresh();
  return null;
}

/** Marca la misma comida de una o varias mascotas, desde la Agenda o Inicio. */
export async function markMeals(planIds: readonly string[], at: string, done: boolean): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return t.session;
  const plans = z.array(z.uuid()).min(1).max(100).safeParse(planIds);
  if (!plans.success || !time.safeParse(at).success || !(await markMealRows(plans.data, await myToday(user.id), at, done))) return t.failed;
  refresh();
  return null;
}

export async function removeRoutine(id: string): Promise<string | null> {
  if (!z.uuid().safeParse(id).success || !(await voidRoutineRow(id))) return t.failed;
  refresh();
  return null;
}

/** «Deshacer», al quitarla: vuelve como estaba, con lo de hoy y su siguiente fecha. */
export async function restoreRoutine(id: string): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return t.session;
  const timeZone = await getMyTimeZone(user.id);
  const routine = await getRemovedRoutine(id, timeZone);
  if (!routine) return t.failed;
  const today = toIsoDate(todayIn(timeZone));
  const again = await saveRoutineRow(null, { ...routine, startsOn: nextDay(routine, today) });
  if (!again) return t.failed;
  if (routine.lastDoneOn === today) for (const moment of routine.marked) await markRoutineRow(again, today, true, moment);
  refresh();
  return null;
}
