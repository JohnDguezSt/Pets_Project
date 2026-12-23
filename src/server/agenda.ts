import "server-only";
import type { Database } from "./database.types";
import { createSupabaseServerClient } from "./supabase";

type Enums = Database["public"]["Enums"];

/** Una toma en la Agenda, con lo necesario de su tratamiento. */
export type AgendaDose = {
  id: string;
  treatmentId: string;
  animalId: string;
  scheduledAt: string;
  status: Enums["dose_status"];
  extra: boolean;
  givenAt: string | null;
  skipReason: Enums["dose_skip_reason"] | null;
  note: string | null;
  medication: string;
  doseAmount: number;
  doseUnit: Enums["dose_unit"];
  doseUnitOther: string | null;
  route: Enums["administration_route"] | null;
  timeZone: string;
  /** El tratamiento sigue activo (si terminó, sus tomas ya no se marcan). */
  treatmentActive: boolean;
  /** Periodo del tratamiento, para saber cuál es su último día. */
  period: { startsAtLocal: string; endsBeforeLocal: string; durationDays: number | null };
};

/**
 * Tomas de los animales activos de la persona entre dos instantes (RLS solo
 * devuelve las de animales con un vínculo vigente suyo). Sin canceladas ni
 * tratamientos anulados.
 */
export async function listAgendaDoses(fromIso: string, toIso: string): Promise<AgendaDose[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("treatment_doses")
    .select(
      "id, treatment_id, animal_id, scheduled_at, status, extra, given_at, skip_reason, note, treatment:treatments!inner(medication, dose_amount, dose_unit, dose_unit_other, route, time_zone, status, starts_at_local, ends_before_local, duration_days), animal:animals!inner(status)",
    )
    .gte("scheduled_at", fromIso)
    .lt("scheduled_at", toIso)
    .eq("animal.status", "active")
    .neq("status", "cancelled")
    .neq("treatment.status", "voided")
    .order("scheduled_at", { ascending: true })
    .order("extra", { ascending: true });
  if (error) throw new Error(`No se pudieron leer las tomas: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    treatmentId: row.treatment_id,
    animalId: row.animal_id,
    scheduledAt: row.scheduled_at,
    status: row.status,
    extra: row.extra,
    givenAt: row.given_at,
    skipReason: row.skip_reason,
    note: row.note,
    medication: row.treatment.medication,
    doseAmount: Number(row.treatment.dose_amount),
    doseUnit: row.treatment.dose_unit,
    doseUnitOther: row.treatment.dose_unit_other,
    route: row.treatment.route,
    timeZone: row.treatment.time_zone,
    treatmentActive: row.treatment.status === "active",
    period: {
      startsAtLocal: row.treatment.starts_at_local,
      endsBeforeLocal: row.treatment.ends_before_local,
      durationDays: row.treatment.duration_days,
    },
  }));
}

/** Animales donde la persona es tutora vigente: solo ahí puede marcar tomas. */
export async function listMyTutorAnimalIds(): Promise<Set<string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("bonds").select("animal_id").eq("kind", "tutor").eq("status", "active");
  if (error) throw new Error(`No se pudieron leer los vínculos: ${error.code}`);
  return new Set(data.map((row) => row.animal_id));
}
