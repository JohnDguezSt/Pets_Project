import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { Database } from "./database.types";
import { createSupabaseServerClient } from "./supabase";

type Enums = Database["public"]["Enums"];

/** Un tratamiento tal como lo ve la interfaz. */
export type Treatment = {
  id: string;
  animalId: string;
  medication: string;
  instructions: string | null;
  prescribedBy: string | null;
  doseAmount: number;
  doseUnit: Enums["dose_unit"];
  doseUnitOther: string | null;
  route: Enums["administration_route"] | null;
  schedule: Enums["treatment_schedule"];
  intervalHours: number | null;
  /** Horas locales «HH:MM». */
  times: string[];
  weekdays: number[] | null;
  dayStep: number;
  /** Inicio y fin exclusivo, en hora local («AAAA-MM-DDTHH:MM:SS»). */
  startsAtLocal: string;
  endsBeforeLocal: string;
  durationDays: number | null;
  timeZone: string;
  doseCount: number;
  status: Enums["treatment_status"];
  finishedAt: string | null;
  createdAt: string;
  /** Conteo de tomas (sin extras). */
  given: number;
  skipped: number;
  cancelled: number;
  /** Instante de la última toma programada (sin contar las canceladas). */
  lastAt: string | null;
};

export type TreatmentDose = {
  id: string;
  scheduledAt: string;
  status: Enums["dose_status"];
  extra: boolean;
  givenAt: string | null;
  skipReason: Enums["dose_skip_reason"] | null;
  note: string | null;
  version: number;
};

const columns =
  "id, animal_id, medication, instructions, prescribed_by, dose_amount, dose_unit, dose_unit_other, route, schedule, interval_hours, times, weekdays, day_step, starts_at_local, ends_before_local, duration_days, time_zone, dose_count, status, finished_at, created_at";

type Row = Database["public"]["Tables"]["treatments"]["Row"];
type Count = { given: number; skipped: number; cancelled: number; lastAt: string | null };
type Counts = Record<string, Count>;
const emptyCount = (): Count => ({ given: 0, skipped: 0, cancelled: 0, lastAt: null });

function tally(count: Count, dose: { status: string; scheduled_at: string }) {
  if (dose.status === "given") count.given += 1;
  else if (dose.status === "skipped") count.skipped += 1;
  else if (dose.status === "cancelled") count.cancelled += 1;
  if (dose.status !== "cancelled" && (!count.lastAt || dose.scheduled_at > count.lastAt)) count.lastAt = dose.scheduled_at;
}

const hhmm = (time: string) => time.slice(0, 5);

function toTreatment(row: Pick<Row, keyof Row>, counts: Counts): Treatment {
  const count = counts[row.id] ?? emptyCount();
  return {
    id: row.id,
    animalId: row.animal_id,
    medication: row.medication,
    instructions: row.instructions,
    prescribedBy: row.prescribed_by,
    doseAmount: Number(row.dose_amount),
    doseUnit: row.dose_unit,
    doseUnitOther: row.dose_unit_other,
    route: row.route,
    schedule: row.schedule,
    intervalHours: row.interval_hours,
    times: row.times.map(hhmm),
    weekdays: row.weekdays,
    dayStep: row.day_step,
    startsAtLocal: row.starts_at_local,
    endsBeforeLocal: row.ends_before_local,
    durationDays: row.duration_days,
    timeZone: row.time_zone,
    doseCount: row.dose_count,
    status: row.status,
    finishedAt: row.finished_at,
    createdAt: row.created_at,
    ...count,
  };
}

/** Cuántas tomas van dadas, omitidas o canceladas en cada tratamiento, y cuándo es la última. */
async function countDoses(ids: string[]): Promise<Counts> {
  if (ids.length === 0) return {};
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("treatment_doses")
    .select("treatment_id, status, scheduled_at")
    .in("treatment_id", ids)
    .eq("extra", false);
  if (error) throw new Error(`No se pudieron contar las tomas: ${error.code}`);
  const counts: Counts = {};
  for (const row of data) tally((counts[row.treatment_id] ??= emptyCount()), row);
  return counts;
}

/**
 * Tratamientos de un animal (sin los anulados), los activos primero.
 * RLS solo devuelve los de animales con un vínculo vigente de la persona.
 */
export const listTreatments = cache(async (animalId: string): Promise<Treatment[]> => {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("treatments")
    .select(columns)
    .eq("animal_id", animalId)
    .neq("status", "voided")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer los tratamientos: ${error.code}`);
  const counts = await countDoses(data.map((row) => row.id));
  const list = data.map((row) => toTreatment(row as Row, counts));
  return [...list.filter((item) => item.status === "active"), ...list.filter((item) => item.status !== "active")];
});

/** Un tratamiento del animal con todas sus tomas, o null si no existe o no es visible. */
export async function getTreatment(
  animalId: string,
  treatmentId: string,
): Promise<{ treatment: Treatment; doses: TreatmentDose[] } | null> {
  if (!z.uuid().safeParse(animalId).success || !z.uuid().safeParse(treatmentId).success) return null;
  const supabase = await createSupabaseServerClient();
  const [treatment, doses] = await Promise.all([
    supabase.from("treatments").select(columns).eq("id", treatmentId).eq("animal_id", animalId).maybeSingle(),
    supabase
      .from("treatment_doses")
      .select("id, scheduled_at, status, extra, given_at, skip_reason, note, version")
      .eq("treatment_id", treatmentId)
      .order("scheduled_at", { ascending: true })
      .order("extra", { ascending: true }),
  ]);
  if (treatment.error) throw new Error(`No se pudo leer el tratamiento: ${treatment.error.code}`);
  if (doses.error) throw new Error(`No se pudieron leer las tomas: ${doses.error.code}`);
  if (!treatment.data || treatment.data.status === "voided") return null;

  const count = emptyCount();
  for (const dose of doses.data) if (!dose.extra) tally(count, dose);
  const counts: Counts = { [treatmentId]: count };

  return {
    treatment: toTreatment(treatment.data as Row, counts),
    doses: doses.data.map((dose) => ({
      id: dose.id,
      scheduledAt: dose.scheduled_at,
      status: dose.status,
      extra: dose.extra,
      givenAt: dose.given_at,
      skipReason: dose.skip_reason,
      note: dose.note,
      version: dose.version,
    })),
  };
}

/** Tratamientos activos de las mascotas activas de la persona (Agenda en escritorio). */
export async function listMyActiveTreatments(): Promise<Treatment[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("treatments")
    .select(`${columns}, animal:animals!inner(status)` as const)
    .eq("status", "active")
    .eq("animal.status", "active")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer los tratamientos: ${error.code}`);
  const counts = await countDoses(data.map((row) => row.id));
  return data.map((row) => toTreatment(row as unknown as Row, counts));
}
