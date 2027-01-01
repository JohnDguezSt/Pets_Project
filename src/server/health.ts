import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { DatePrecision } from "@/domain/animals/age";
import { type VaccinePart, vaccineParts } from "@/domain/vaccines/schedule";
import { isParasiteForm, isParasiteLasts, type ParasiteForm, type ParasiteLasts, type ParasiteTarget, parasiteTargets } from "@/domain/parasites/parasites";
import type { Database } from "./database.types";
import { createSupabaseServerClient } from "./supabase";

type Enums = Database["public"]["Enums"];

type RecordKind = Enums["health_record_kind"];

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

/** Lo que se le dio contra parásitos y cuándo le toca otra vez cada cosa. */
export type ParasiteDetails = {
  form: ParasiteForm;
  product: string | null;
  /** Cuánto protege de pulgas y garrapatas; null si no se sabe. */
  lasts: ParasiteLasts | null;
  /** Siempre en el mismo orden. */
  targets: { target: ParasiteTarget; nextDueOn: string | null; nextDueSuggested: boolean }[];
};

/** Una consulta con el veterinario. */
export type VisitDetails = {
  reason: Enums["visit_reason"];
  detail: string | null;
  attendedBy: string | null;
  instructions: string | null;
  /** Lo que se le preguntó, con su respuesta («» si no hubo). */
  questions: { question: string; answer: string }[];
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
  visit: VisitDetails | null;
  parasite: ParasiteDetails | null;
  /** La consulta de la que salió, si la hay. */
  visitId: string | null;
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
  visit: VisitDetails | null;
  parasite: ParasiteDetails | null;
};

const columns =
  "id, animal_id, kind, occurred_on, occurred_precision, note, status, void_reason, void_note, voided_at, version, created_by, created_at, visit_id, visit:health_record_visits(reason, detail, attended_by, instructions, questions, answers), vaccine:health_record_vaccines(vaccine_name, next_due_on, next_due_suggested, administered_by, components), weight:health_record_weights(value, unit, grams, method), parasite:health_record_parasites(form, product, lasts, targets:health_record_protections(target, next_due_on, next_due_suggested))";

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
  visit_id: string | null;
  visit: {
    reason: Enums["visit_reason"];
    detail: string | null;
    attended_by: string | null;
    instructions: string | null;
    questions: string[];
    answers: string[];
  } | null;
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
  parasite: ParasiteRow | null;
};

type ParasiteRow = {
  form: string;
  product: string | null;
  lasts: string | null;
  targets: { target: string; next_due_on: string | null; next_due_suggested: boolean }[];
};

const toParasite = (row: ParasiteRow): ParasiteDetails => ({
  form: isParasiteForm(row.form) ? row.form : "tablet",
  product: row.product,
  lasts: isParasiteLasts(row.lasts) ? row.lasts : null,
  targets: parasiteTargets.flatMap((target) => {
    const found = row.targets.find((item) => item.target === target);
    return found ? [{ target, nextDueOn: found.next_due_on, nextDueSuggested: found.next_due_suggested }] : [];
  }),
});

const toVisit = (row: NonNullable<Row["visit"]>): VisitDetails => ({
  reason: row.reason,
  detail: row.detail,
  attendedBy: row.attended_by,
  instructions: row.instructions,
  questions: row.questions.map((question, index) => ({ question, answer: row.answers[index] ?? "" })),
});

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
    visit: row.visit && toVisit(row.visit),
    parasite: row.parasite && toParasite(row.parasite),
    visitId: row.visit_id,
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
      reason: z.enum(["checkup", "vaccines", "sick", "follow_up", "studies", "surgery", "other"]).optional(),
      detail: z.string().nullable().optional(),
      attended_by: z.string().nullable().optional(),
      instructions: z.string().nullable().optional(),
      questions: z.array(z.string()).optional(),
      answers: z.array(z.string()).optional(),
      form: z.string().optional(),
      product: z.string().nullable().optional(),
      lasts: z.string().nullable().optional(),
      targets: z.array(z.object({ target: z.string(), next_due_on: z.string().nullable(), next_due_suggested: z.boolean() })).optional(),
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
    visit: details.reason
      ? toVisit({
          reason: details.reason,
          detail: details.detail ?? null,
          attended_by: details.attended_by ?? null,
          instructions: details.instructions ?? null,
          questions: details.questions ?? [],
          answers: details.answers ?? [],
        })
      : null,
    parasite: details.form
      ? toParasite({ form: details.form, product: details.product ?? null, lasts: details.lasts ?? null, targets: details.targets ?? [] })
      : null,
  };
}

/**
 * Vacunas y desparasitaciones vigentes de los animales activos de la persona (RLS limita a los
 * suyos), lo más reciente arriba. Para «Próximos cuidados» en Inicio.
 */
export async function listMyRepeatingCare(): Promise<HealthRecord[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("health_records")
    .select(`${columns}, animal:animals!inner(status)` as const)
    .in("kind", ["vaccine", "parasite"])
    .eq("status", "active")
    .eq("animal.status", "active")
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer los cuidados que se repiten: ${error.code}`);
  return (data as unknown as Row[]).map(toRecord);
}

/** La consulta vigente de la que sale otra cosa, por su dato en la dirección; null si no es de ese animal. */
export async function activeConsult(animalId: string, consultId: unknown): Promise<HealthRecord | null> {
  if (typeof consultId !== "string") return null;
  const record = (await listHealthRecords(animalId)).find((item) => item.id === consultId);
  return record?.visit && record.status === "active" ? record : null;
}

/** Las últimas vacunas, desparasitaciones, pesos y consultas de los animales activos de la persona (o de uno), lo más reciente arriba. */
export async function listMyLatestCare(limit: number, animalId?: string): Promise<HealthRecord[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("health_records")
    .select(`${columns}, animal:animals!inner(status)` as const)
    .in("kind", ["vaccine", "parasite", "weight", "visit"])
    .eq("status", "active")
    .eq("animal.status", "active");
  if (animalId) query = query.eq("animal_id", animalId);
  const { data, error } = await query
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`No se pudieron leer los últimos cuidados: ${error.code}`);
  return (data as unknown as Row[]).map(toRecord);
}
