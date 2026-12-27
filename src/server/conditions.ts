import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { DatePrecision } from "@/domain/animals/age";
import type { ConditionKind } from "@/domain/conditions/conditions";
import { createSupabaseServerClient } from "./supabase";

/** Una afección, alergia, reacción o cirugía de una mascota. */
export type Condition = {
  id: string;
  kind: ConditionKind;
  name: string;
  /** Sospecha de la persona: su veterinario no la ha confirmado. */
  suspected: boolean;
  /** Ya no la tiene. */
  resolved: boolean;
  onMedication: boolean;
  /** Desde cuándo o cuándo fue (AAAA-MM-DD), con la precisión que se sabe. */
  sinceOn: string | null;
  sincePrecision: DatePrecision | null;
  veterinarian: string | null;
  note: string | null;
  /** La consulta en la que se la encontraron. */
  visitId: string | null;
};

/** Los antecedentes vigentes de una mascota, del primero al último que se anotó. RLS solo devuelve los suyos. */
export const listConditions = cache(async (animalId: string): Promise<Condition[]> => {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animal_conditions")
    .select("id, kind, name, suspected, resolved, on_medication, since_on, since_precision, veterinarian_name, note, visit_id")
    .eq("animal_id", animalId)
    .eq("status", "active")
    .order("created_at")
    .order("id");
  if (error) throw new Error(`No se pudieron leer los antecedentes: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    suspected: row.suspected,
    resolved: row.resolved,
    onMedication: row.on_medication,
    sinceOn: row.since_on,
    sincePrecision: row.since_precision,
    veterinarian: row.veterinarian_name,
    note: row.note,
    visitId: row.visit_id,
  }));
});
