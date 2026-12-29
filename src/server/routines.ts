import "server-only";
import { cache } from "react";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { byMeal } from "@/domain/feeding/feeding";
import { rhythmOf, type Plan, type Rhythm, type Moment, momentOf, momentsOf, type RoutineKind, routineKind } from "@/domain/routines/routines";
import { createSupabaseServerClient } from "./supabase";

export type Routine = Plan & {
  id: string;
  kind: RoutineKind;
  name: string | null;
  /** Las suyas que alcanza a ver. */
  animalIds: string[];
  /** «HH:MM», en orden; ninguna, a cualquier hora. */
  times: string[];
  /** Lo que se marcó el último día que se hizo. */
  marked: Moment[];
  remind: boolean;
  /** Cuándo se guardó por última vez, en su zona. */
  savedOn: string;
};

type Row = {
  id: string;
  kind: string;
  name: string | null;
  schedule: Rhythm["schedule"];
  weekdays: number[] | null;
  every_count: number | null;
  every_unit: "day" | "week" | "month" | null;
  starts_on: string;
  at_times: string[];
  remind: boolean;
  last_done_on: string | null;
  updated_at: string;
  animals: { animal_id: string }[];
  marks: { day: string; moment: string; marked_at: string }[];
};

const COLUMNS =
  "id, kind, name, schedule, weekdays, every_count, every_unit, starts_on, at_times, remind, last_done_on, updated_at, animals:routine_animals(animal_id), marks:routine_marks(day, moment, marked_at)";

/** Las marcas de un día: una por momento, o la del día completo. */
const DAY_MARKS = 4;

function toRoutine(row: Row, timeZone: string): Routine {
  const times = row.at_times.map((time) => time.slice(0, 5)).sort(byMeal);
  const last = row.marks.filter((mark) => mark.day === row.last_done_on);
  const marked = last.map((mark) => momentOf(mark.moment));
  return {
    id: row.id,
    kind: routineKind(row.kind),
    name: row.name,
    animalIds: row.animals.map((animal) => animal.animal_id),
    rhythm: rhythmOf(row),
    startsOn: row.starts_on,
    times,
    marked,
    partial: momentsOf(times).some((moment) => !marked.includes(moment)),
    remind: row.remind,
    lastDoneOn: row.last_done_on,
    doneSinceSaved: last.some((mark) => mark.marked_at > row.updated_at),
    savedOn: toIsoDate(todayIn(timeZone, new Date(row.updated_at))),
  };
}

/** Las rutinas de sus mascotas. RLS: solo las de alguna con vínculo activo. */
export const listRoutines = cache(async (timeZone: string): Promise<Routine[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("routines")
    .select(COLUMNS)
    .eq("status", "active")
    .order("created_at")
    .order("day", { referencedTable: "routine_marks", ascending: false })
    .limit(DAY_MARKS, { referencedTable: "routine_marks" });
  if (error) throw new Error(`No se pudieron leer las rutinas: ${error.code}`);
  return data.map((row) => toRoutine(row, timeZone));
});

export type RoutineInput = Pick<Routine, "kind" | "name" | "animalIds" | "rhythm" | "startsOn" | "times" | "remind">;

/** Guarda una rutina, nueva o ya existente. Devuelve su id, o null si la base no lo aceptó. */
export async function saveRoutineRow(id: string | null, input: RoutineInput): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { rhythm } = input;
  const { data, error } = await supabase.rpc("save_routine", {
    // La función acepta nulo para una nueva; los tipos generados no lo dicen.
    p_id: id as string,
    p_animal_ids: input.animalIds,
    p_input: {
      kind: input.kind,
      name: input.name,
      schedule: rhythm.schedule,
      ...(rhythm.schedule === "weekdays" ? { weekdays: rhythm.weekdays.map(String) } : {}),
      ...(rhythm.schedule === "every" ? { every_count: rhythm.count, every_unit: rhythm.unit } : {}),
      starts_on: input.startsOn,
      at_times: input.times,
      remind: input.remind,
    },
  });
  return error ? null : data;
}

/** Vale para todas sus mascotas. Quitar «day» quita también los momentos de ese día. */
export async function markRoutineRow(id: string, day: string, done: boolean, moment: Moment): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("mark_routine", { p_id: id, p_day: day, p_done: done, p_moment: moment });
  return !error;
}

/** Deja de verse, pero no se borra. */
export async function voidRoutineRow(id: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("void_routine", { p_id: id });
  return !error;
}

/** Una que se acaba de quitar, para volver a ponerla. */
export async function getRemovedRoutine(id: string, timeZone: string): Promise<Routine | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("routines")
    .select(COLUMNS)
    .eq("id", id)
    .eq("status", "voided")
    .order("day", { referencedTable: "routine_marks", ascending: false })
    .limit(DAY_MARKS, { referencedTable: "routine_marks" })
    .maybeSingle();
  return data ? toRoutine(data, timeZone) : null;
}
