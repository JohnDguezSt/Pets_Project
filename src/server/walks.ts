import "server-only";
import { z } from "zod";
import { getMyAccount } from "./account";
import { getCurrentUser } from "./auth";
import { createSupabaseServerClient } from "./supabase";

export type Walk = {
  id: string;
  startedAt: string;
  seconds: number;
  /** Las suyas que alcanza a ver. */
  animalIds: string[];
  /** Lo anotó quien está viendo: solo así puede corregirlo o quitarlo. */
  mine: boolean;
};

/** Los paseos de una mascota desde un momento, el último primero. RLS: solo con vínculo activo. */
export async function listWalks(animalId: string, since: Date, limit = 1000): Promise<Walk[]> {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const user = await getCurrentUser();
  const [{ data, error }, me] = await Promise.all([
    supabase
      .from("walks")
      .select("id, started_at, duration_seconds, created_by, one:walk_animals!inner(animal_id), animals:walk_animals(animal_id)")
      .eq("one.animal_id", animalId)
      .eq("status", "active")
      .gte("started_at", since.toISOString())
      .order("started_at", { ascending: false })
      .limit(limit),
    user && getMyAccount(user.id),
  ]);
  if (error) throw new Error(`No se pudieron leer los paseos: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    startedAt: row.started_at,
    seconds: row.duration_seconds,
    animalIds: row.animals.map((animal) => animal.animal_id),
    mine: row.created_by === me?.id,
  }));
}

/** `refused`: la base no lo acepta y no lo aceptará; `failed`: se puede volver a intentar. */
export type WalkResult = "saved" | "refused" | "failed";

/** Reglas de la base (permiso, datos fuera de rango): reintentar no cambia nada. */
const resultOf = (error: { code: string } | null): WalkResult => (!error ? "saved" : /^(22|23|42)/.test(error.code) ? "refused" : "failed");

/** Guarda un paseo terminado o corrige uno propio: el mismo id nunca lo duplica. */
export async function saveWalkRow(id: string, animalIds: string[], startedAt: string, seconds: number): Promise<WalkResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_walk", { p_id: id, p_animal_ids: animalIds, p_input: { started_at: startedAt, duration_seconds: seconds } });
  return resultOf(error);
}

/** Deja de verse, pero no se borra. */
export async function voidWalkRow(id: string): Promise<WalkResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("void_walk", { p_id: id });
  return resultOf(error);
}
