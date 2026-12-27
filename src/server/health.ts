import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { DatePrecision } from "@/domain/animals/age";
import { type VaccinePart, vaccineParts } from "@/domain/vaccines/schedule";
import type { Database } from "./database.types";
import { createSupabaseServerClient } from "./supabase";

type Enums = Database["public"]["Enums"];

/**
 * Tipos que la interfaz muestra hoy. La base ya admite consultas («visit»),
 * pero ninguna pantalla las crea todavía.
 */
type RecordKind = Exclude<Enums["health_record_kind"], "visit">;

export type VaccineDetails = {
  name: string;
  nextDueOn: string | null;
  /** La próxima fecha es la que sugirió la app, no una que indicó el veterinario. */
  nextDueSuggested: boolean;
  administeredBy: string | null;
  /** Qué incluye, si es combinada y se sabe. */
  parts: VaccinePart[] | null;
};
export type WeightDetails = {
  value: number;
  unit: Enums["weight_unit"];
  grams: number;
  method: Enums["weight_method"];
};

/** Un registro del expediente tal como lo ve la interfaz. */
export type HealthRecord = {
  id: string;
  animalId: string;
  kind: RecordKind;
  occurredOn: string;
  precision: DatePrecision;
  note: string | null;
  status: Enums["record_status"];
  voidReason: Enums["void_reason"] | null;
  voidNote: string | null;
  voidedAt: string | null;
  /** Empieza en 1; cada corrección la sube. */
  version: number;
  createdBy: string | null;
  createdAt: string;
  vaccine: VaccineDetails | null;
  weight: WeightDetails | null;
};

/** Una versión anterior: lo que decía el registro antes de una corrección. */
export type HealthRecordVersion = {
  version: number;
  replacedAt: string;
  occurredOn: string;
  precision: DatePrecision;
  note: string | null;
  vaccine: VaccineDetails | null;
  weight: Omit<WeightDetails, "grams"> | null;
};

const columns =
  "id, animal_id, kind, occurred_on, occurred_precision, note, status, void_reason, void_note, voided_at, version, created_by, created_at, vaccine:health_record_vaccines(vaccine_name, next_due_on, next_due_suggested, administered_by, components), weight:health_record_weights(value, unit, grams, method)";

type Row = {
  id: string;
  animal_id: string;
  kind: RecordKind;
  occurred_on: string;
  occurred_precision: DatePrecision;
  note: string | null;
  status: Enums["record_status"];
  void_reason: Enums["void_reason"] | null;
  void_note: string | null;
  voided_at: string | null;
  version: number;
  created_by: string | null;
  created_at: string;
  vaccine: {
    vaccine_name: string;
    next_due_on: string | null;
    next_due_suggested: boolean;
    administered_by: string | null;
    components: string[] | null;
  } | null;
  weight: {
    value: number;
    unit: Enums["weight_unit"];
    grams: number | null;
    method: Enums["weight_method"];
  } | null;
};

/** Solo las que la app conoce. */
const toParts = (keys: readonly string[] | null | undefined): VaccinePart[] | null => {
  const parts = (Object.keys(vaccineParts) as VaccinePart[]).filter((part) => keys?.includes(part));
  return parts.length > 0 ? parts : null;
};

function toRecord(row: Row): HealthRecord {
  return {
    id: row.id,
    animalId: row.animal_id,
    kind: row.kind,
    occurredOn: row.occurred_on,
    precision: row.occurred_precision,
    note: row.note,
    status: row.status,
    voidReason: row.void_reason,
    voidNote: row.void_note,
    voidedAt: row.voided_at,
    version: row.version,
    createdBy: row.created_by,
    createdAt: row.created_at,
    vaccine: row.vaccine
      ? {
          name: row.vaccine.vaccine_name,
          nextDueOn: row.vaccine.next_due_on,
          nextDueSuggested: row.vaccine.next_due_suggested,
          administeredBy: row.vaccine.administered_by,
          parts: toParts(row.vaccine.components),
        }
      : null,
    weight: row.weight
      ? {
          value: Number(row.weight.value),
          unit: row.weight.unit,
          grams: Number(row.weight.grams),
          method: row.weight.method,
        }
      : null,
  };
}

/**
 * Todo el expediente de un animal, anulados incluidos, lo más reciente
 * arriba. RLS solo devuelve registros de animales con un vínculo activo de
 * la persona; un animal ajeno da una lista vacía.
 */
export const listHealthRecords = cache(
  async (animalId: string): Promise<HealthRecord[]> => {
    if (!z.uuid().safeParse(animalId).success) return [];
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("health_records")
      .select(columns)
      .eq("animal_id", animalId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(`No se pudo leer el expediente: ${error.code}`);
    return (data as unknown as Row[]).map(toRecord);
  },
);

/** Un registro del animal con sus versiones anteriores, o null si no existe o no es visible. */
export async function getHealthRecord(
  animalId: string,
  recordId: string,
): Promise<{ record: HealthRecord; versions: HealthRecordVersion[] } | null> {
  if (
    !z.uuid().safeParse(animalId).success ||
    !z.uuid().safeParse(recordId).success
  )
    return null;
  const supabase = await createSupabaseServerClient();
  const [record, versions] = await Promise.all([
    supabase
      .from("health_records")
      .select(columns)
      .eq("id", recordId)
      .eq("animal_id", animalId)
      .maybeSingle(),
    supabase
      .from("health_record_versions")
      .select("version, data, replaced_at")
      .eq("record_id", recordId)
      .order("version", { ascending: false }),
  ]);
  if (record.error)
    throw new Error(`No se pudo leer el registro: ${record.error.code}`);
  if (versions.error)
    throw new Error(
      `No se pudieron leer las versiones: ${versions.error.code}`,
    );
  if (!record.data) return null;

  return {
    record: toRecord(record.data as unknown as Row),
    versions: versions.data.map((row) =>
      toVersion(row.version, row.replaced_at, row.data),
    ),
  };
}

const snapshot = z.object({
  occurred_on: z.string(),
  occurred_precision: z.enum(["day", "month", "year"]),
  note: z.string().nullable(),
  details: z
    .object({
      vaccine_name: z.string().optional(),
      next_due_on: z.string().nullable().optional(),
      // Las versiones guardadas antes de las sugerencias no lo traen.
      next_due_suggested: z.boolean().optional(),
      administered_by: z.string().nullable().optional(),
      components: z.array(z.string()).nullable().optional(),
      value: z.coerce.number().optional(),
      unit: z.enum(["kg", "g", "lb"]).optional(),
      method: z.enum(["scale", "vet", "estimate"]).optional(),
    })
    .nullable(),
});

function toVersion(
  version: number,
  replacedAt: string,
  data: unknown,
): HealthRecordVersion {
  const parsed = snapshot.parse(data);
  const details = parsed.details ?? {};
  return {
    version,
    replacedAt,
    occurredOn: parsed.occurred_on,
    precision: parsed.occurred_precision,
    note: parsed.note,
    vaccine:
      details.vaccine_name !== undefined
        ? {
            name: details.vaccine_name,
            nextDueOn: details.next_due_on ?? null,
            nextDueSuggested: details.next_due_suggested ?? false,
            administeredBy: details.administered_by ?? null,
            parts: toParts(details.components),
          }
        : null,
    weight:
      details.value !== undefined && details.unit && details.method
        ? { value: details.value, unit: details.unit, method: details.method }
        : null,
  };
}

/**
 * Vacunas vigentes de los animales activos de la persona (RLS limita a los
 * suyos), lo más reciente arriba. Para «Próximos cuidados» en Inicio.
 */
export async function listMyActiveVaccines(): Promise<HealthRecord[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("health_records")
    .select(`${columns}, animal:animals!inner(status)` as const)
    .eq("kind", "vaccine")
    .eq("status", "active")
    .eq("animal.status", "active")
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer las vacunas: ${error.code}`);
  return (data as unknown as Row[]).map(toRecord);
}
