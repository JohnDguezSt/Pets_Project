import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "./supabase";

/** Una comida que se marcó: a qué hora tocaba y de qué plan. */
export type MealDone = { day: string; time: string; food: string; portion: string | null };
/** Un día en que se marcó una rutina. */
export type ChoreDone = { day: string; moment: string; markedAt: string; kind: string; name: string | null };

/** Las comidas y rutinas marcadas de una mascota, lo más reciente primero. RLS: solo con vínculo activo. */
export async function listMarks(animalId: string, limit: number): Promise<{ meals: MealDone[]; chores: ChoreDone[] }> {
  if (!z.uuid().safeParse(animalId).success) return { meals: [], chores: [] };
  const supabase = await createSupabaseServerClient();
  const [meals, chores] = await Promise.all([
    supabase
      .from("feeding_marks")
      .select("day, at_time, plan:feeding_plans!inner(animal_id, status, food, portion)")
      .eq("plan.animal_id", animalId)
      .eq("plan.status", "active")
      .order("day", { ascending: false })
      .order("at_time")
      .limit(limit),
    supabase
      .from("routine_marks")
      .select("day, moment, marked_at, routine:routines!inner(kind, name, status, one:routine_animals!inner(animal_id))")
      .eq("routine.one.animal_id", animalId)
      .eq("routine.status", "active")
      .order("day", { ascending: false })
      .order("marked_at")
      .limit(limit),
  ]);
  const error = meals.error ?? chores.error;
  if (error) throw new Error(`No se pudo leer lo de cada día: ${error.code}`);
  return {
    meals: meals.data!.map((row) => ({ day: row.day, time: row.at_time.slice(0, 5), food: row.plan.food, portion: row.plan.portion })),
    chores: chores.data!.map((row) => ({ day: row.day, moment: row.moment, markedAt: row.marked_at, kind: row.routine.kind, name: row.routine.name })),
  };
}
