"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { MEALS, mealOf } from "@/domain/feeding/feeding";
import { type Moment, momentOf, momentsOf, ROUTINE_PETS_MAX } from "@/domain/routines/routines";
import { WALK_MAX_SECONDS } from "@/domain/walks/walks";
import { localParts } from "@/features/treatments/format";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { listRoutines, markRoutineRow } from "@/server/routines";
import { saveWalkRow, voidWalkRow, type WalkResult } from "@/server/walks";

/** Una rutina que el paseo dejó hecha. */
export type Marked = { routine: string; day: string; moment: Moment };

const input = z.object({
  animalIds: z.array(z.uuid()).min(1).max(ROUTINE_PETS_MAX),
  startedAt: z.int().positive().max(8.64e15),
  seconds: z.int().min(1).max(WALK_MAX_SECONDS),
});
const marks = z.array(z.object({ routine: z.uuid(), day: z.iso.date(), moment: z.string() })).max(50);

function refresh() {
  revalidatePath("/agenda");
  revalidatePath("/mis-mascotas", "layout");
  revalidatePath("/");
}

/**
 * Guarda un paseo y deja hecha la rutina «Paseo» de quienes fueron. Se puede repetir
 * sin duplicar nada. Sin sesión se reintenta: el paseo espera en el teléfono.
 */
export async function saveWalkAction(id: string, value: z.input<typeof input>): Promise<{ result: WalkResult; marked: Marked[] }> {
  const user = await getCurrentUser();
  if (!user) return { result: "failed", marked: [] };
  const parsed = input.safeParse(value);
  if (!z.uuid().safeParse(id).success || !parsed.success) return { result: "refused", marked: [] };
  const { animalIds, startedAt, seconds } = parsed.data;
  const started = new Date(startedAt);
  const result = await saveWalkRow(id, animalIds, started.toISOString(), seconds);
  if (result !== "saved") return { result, marked: [] };

  const timeZone = await getMyTimeZone(user.id);
  const { date, time } = localParts(started, timeZone);
  const marked: Marked[] = [];
  // Uno que se quedó pendiente desde ayer ya no cambia lo de hoy.
  if (date === toIsoDate(todayIn(timeZone))) {
    for (const routine of await listRoutines(timeZone)) {
      if (routine.kind !== "walk" || !routine.animalIds.some((animal) => animalIds.includes(animal))) continue;
      const moment = nearest(routine.times, time);
      const already = routine.lastDoneOn === date && routine.marked.includes(moment);
      if (!already && (await markRoutineRow(routine.id, date, true, moment))) marked.push({ routine: routine.id, day: date, moment });
    }
  }
  refresh();
  return { result, marked };
}

/** Mañana, tarde o noche: la del paseo o la más cercana de las suyas. Siempre la misma para la misma hora. */
function nearest(times: readonly string[], time: string): Moment {
  const moments = momentsOf(times);
  if (moments.length === 0) return "day";
  const at = MEALS.indexOf(mealOf(time));
  return moments.toSorted((a, b) => Math.abs(MEALS.indexOf(a) - at) - Math.abs(MEALS.indexOf(b) - at))[0]!;
}

/** Quita un paseo propio y desmarca lo que él dejó hecho. */
export async function removeWalkAction(id: string, marked: readonly Marked[]): Promise<WalkResult> {
  if (!(await getCurrentUser())) return "failed";
  const parsed = marks.safeParse(marked);
  if (!z.uuid().safeParse(id).success || !parsed.success) return "refused";
  const result = await voidWalkRow(id);
  if (result !== "saved") return result;
  for (const { routine, day, moment } of parsed.data) await markRoutineRow(routine, day, false, momentOf(moment));
  refresh();
  return result;
}
