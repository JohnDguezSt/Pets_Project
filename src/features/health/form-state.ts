import type { VaccinePart } from "@/domain/vaccines/schedule";

/** Tipos de registro de salud que se capturan en este hito. */
export type HealthKind = "vaccine" | "weight" | "note";

/** Una consulta tiene su propia página y su propio formulario (features/consults). */
export const isHealthKind = (kind: string): kind is HealthKind => kind in slugByKind;

/** Campos que pueden mostrar un error. */
export type HealthField =
  | "vaccineName"
  | "date"
  | "nextDue"
  | "administeredBy"
  | "note"
  | "value";

/** Lo que la persona escribió, para volver a mostrarlo si hay errores. */
export type HealthFormValues = {
  vaccineName?: string;
  datePrecision?: string;
  dateDay?: string;
  dateMonth?: string;
  dateYear?: string;
  hasNext?: boolean;
  nextDue?: string;
  /** Aceptó la fecha que sugirió la app. */
  nextSuggested?: boolean;
  administeredBy?: string;
  /** Qué incluye una vacuna combinada; vacío, no se sabe. */
  parts?: readonly VaccinePart[];
  note?: string;
  value?: string;
  unit?: string;
  method?: string;
};

export type HealthFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<HealthField, string>>;
  values?: HealthFormValues;
  /** Cambia en cada envío con error para volver a montar los campos con `values`. */
  attempt: number;
};

/** Segmento de la URL de cada tipo. */
export const kindBySlug = {
  vacuna: "vaccine",
  peso: "weight",
  nota: "note",
} as const satisfies Record<string, HealthKind>;
export type HealthSlug = keyof typeof kindBySlug;
export const slugByKind = {
  vaccine: "vacuna",
  weight: "peso",
  note: "nota",
} as const satisfies Record<HealthKind, HealthSlug>;

type RecordLike = {
  occurredOn: string;
  precision: "day" | "month" | "year";
  note: string | null;
  vaccine: {
    name: string;
    nextDueOn: string | null;
    nextDueSuggested: boolean;
    administeredBy: string | null;
    parts: readonly VaccinePart[] | null;
  } | null;
  weight: { value: number; unit: string; method: string } | null;
};

/** Valores del formulario a partir de un registro guardado (para corregirlo). */
export function valuesFromRecord(record: RecordLike): HealthFormValues {
  const [year, month] = record.occurredOn.split("-");
  return {
    datePrecision: record.precision,
    dateDay: record.precision === "day" ? record.occurredOn : undefined,
    dateMonth: record.precision === "month" ? String(Number(month)) : undefined,
    dateYear: record.precision === "day" ? undefined : year,
    note: record.note ?? undefined,
    vaccineName: record.vaccine?.name,
    hasNext: Boolean(record.vaccine?.nextDueOn),
    nextDue: record.vaccine?.nextDueOn ?? undefined,
    nextSuggested: record.vaccine?.nextDueSuggested,
    administeredBy: record.vaccine?.administeredBy ?? undefined,
    parts: record.vaccine?.parts ?? undefined,
    value: record.weight ? String(record.weight.value) : undefined,
    unit: record.weight?.unit,
    method: record.weight?.method,
  };
}
