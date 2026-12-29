import "server-only";
import { cache } from "react";
import { z } from "zod";
import { byMeal, type FoodKind } from "@/domain/feeding/feeding";
import { createSupabaseServerClient } from "./supabase";

export type FeedingPlan = {
  id: string;
  /** Uno o varios en el mismo plato: croquetas con sobre. */
  kinds: FoodKind[];
  food: string;
  portion: string | null;
  /** «HH:MM», en el orden del día. */
  times: string[];
  byVet: boolean;
  avoid: string[];
  remind: boolean;
  /** Desde y hasta cuándo (AAAA-MM-DD); sin fin, es lo que come ahora. */
  startedOn: string | null;
  endedOn: string | null;
  /** Por qué empezó con este. */
  reason: string | null;
};

/** Lo que come y lo que comía, lo más reciente primero. RLS: solo si hay un vínculo activo con el animal. */
export const listFeeding = cache(async (animalId: string): Promise<FeedingPlan[]> => {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("feeding_plans")
    .select("id, kind, mixed_with, food, portion, times, by_vet, avoid, remind, started_on, ended_on, change_reason")
    .eq("animal_id", animalId)
    .eq("status", "active")
    .order("ended_on", { ascending: false, nullsFirst: true })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudo leer lo que come: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    kinds: [row.kind, ...row.mixed_with],
    food: row.food,
    portion: row.portion,
    times: row.times.map((time) => time.slice(0, 5)).sort(byMeal),
    byVet: row.by_vet,
    avoid: row.avoid,
    remind: row.remind,
    startedOn: row.started_on,
    endedOn: row.ended_on,
    reason: row.change_reason,
  }));
});

/** Una comida que ya se marcó: con qué plan, porque pudo cambiar de alimento ese mismo día. */
export type MealMark = { planId: string; time: string };

export async function listMealMarks(animalId: string, day: string): Promise<MealMark[]> {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("feeding_marks")
    .select("plan_id, at_time, feeding_plans!inner(animal_id, status)")
    .eq("feeding_plans.animal_id", animalId)
    .eq("feeding_plans.status", "active")
    .eq("day", day);
  if (error) throw new Error(`No se pudieron leer sus comidas: ${error.code}`);
  return data.map((row) => ({ planId: row.plan_id, time: row.at_time.slice(0, 5) }));
}

export type PlateInput = Pick<FeedingPlan, "kinds" | "food" | "portion" | "times" | "byVet" | "avoid" | "remind"> & {
  /** Sin él, al corregir se queda como estaba. */
  startedOn?: string | null;
  reason?: string | null;
};

/** Guarda lo que come ahora o, con `change`, termina lo anterior y empieza esto. Dice si la base lo aceptó. */
export async function savePlateRow(animalId: string, input: PlateInput, { change }: { change: boolean }): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc(change ? "change_feeding" : "save_feeding", {
    p_animal_id: animalId,
    p_input: {
      kind: input.kinds[0],
      mixed_with: input.kinds.slice(1),
      food: input.food,
      portion: input.portion,
      times: input.times,
      by_vet: input.byVet,
      avoid: input.avoid,
      remind: input.remind,
      ...(input.startedOn === undefined ? {} : { started_on: input.startedOn }),
      ...(input.reason === undefined ? {} : { change_reason: input.reason }),
    },
  });
  return !error;
}

/** Vuelve a poner lo que comía cuando se acaba de quitar. */
export async function restorePlateRow(animalId: string, id: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from("feeding_plans")
    .select("kind, mixed_with, food, portion, times, by_vet, avoid, remind, started_on, change_reason")
    .eq("animal_id", animalId)
    .eq("id", id)
    .maybeSingle();
  if (!row) return false;
  const { kind, mixed_with: mixed, by_vet: byVet, started_on: startedOn, change_reason: reason, ...plate } = row;
  return savePlateRow(animalId, { ...plate, kinds: [kind, ...mixed], byVet, startedOn, reason }, { change: false });
}

/** Quita un alimento, el actual o uno anterior: deja de verse, pero no se borra. */
export async function voidPlateRow(id: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("void_feeding", { p_id: id });
  return !error;
}

/** Vale para varias mascotas que comen a la misma hora. */
export async function markMealRows(planIds: string[], day: string, time: string, done: boolean): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("mark_meals", { p_plan_ids: planIds, p_day: day, p_time: time, p_done: done });
  return !error;
}

export type MealsOfDay = {
  /** Lo que comen ahora las que piden recordatorio. */
  plans: (Pick<FeedingPlan, "id" | "kinds" | "times"> & { animalId: string })[];
  /** Lo ya marcado ese día: pudo ser con el alimento anterior. */
  marks: (MealMark & { animalId: string })[];
};

/** Las comidas que se recuerdan en la Agenda y en Inicio, de todas sus mascotas. */
export async function listMealsToRemind(day: string): Promise<MealsOfDay> {
  const supabase = await createSupabaseServerClient();
  const [plans, marks] = await Promise.all([
    supabase.from("feeding_plans").select("id, animal_id, kind, mixed_with, times").eq("status", "active").eq("remind", true).is("ended_on", null),
    supabase.from("feeding_marks").select("plan_id, at_time, plan:feeding_plans!inner(animal_id, status)").eq("plan.status", "active").eq("day", day),
  ]);
  const error = plans.error ?? marks.error;
  if (error) throw new Error(`No se pudieron leer las comidas: ${error.code}`);
  return {
    plans: plans.data!.map((row) => ({ id: row.id, animalId: row.animal_id, kinds: [row.kind, ...row.mixed_with], times: row.times.map((time) => time.slice(0, 5)) })),
    marks: marks.data!.map((row) => ({ planId: row.plan_id, animalId: row.plan.animal_id, time: row.at_time.slice(0, 5) })),
  };
}
