import type { ParasiteForm, ParasiteLasts, ParasiteTarget } from "@/domain/parasites/parasites";
import type { VaccinePart } from "@/domain/vaccines/schedule";

/** Tipos de registro de salud que se capturan en este hito. */
export type HealthKind = "vaccine" | "parasite" | "weight" | "note";

/** Una consulta tiene su propia página y su propio formulario (features/consults). */
export const isHealthKind = (kind: string): kind is HealthKind => kind in slugByKind;

/** Campos que pueden mostrar un error. */
export type HealthField =
  | "vaccineName"
  | "date"
  | "nextDue"
  | "administeredBy"
  | "product"
  | "targets"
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
  /** Lo que se le dio contra parásitos. */
  form?: ParasiteForm;
  product?: string;
  targets?: readonly ParasiteTarget[];
  lasts?: ParasiteLasts;
  /** La próxima fecha de cada cosa; vacía, sin fecha. */
  due?: Partial<Record<ParasiteTarget, { date: string; suggested: boolean }>>;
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
  desparasitar: "parasite",
  peso: "weight",
  nota: "note",
} as const satisfies Record<string, HealthKind>;
export type HealthSlug = keyof typeof kindBySlug;
export const slugByKind = {
  vaccine: "vacuna",
  parasite: "desparasitar",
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
  parasite: {
    form: ParasiteForm;
    product: string | null;
    lasts: ParasiteLasts | null;
    targets: readonly { target: ParasiteTarget; nextDueOn: string | null; nextDueSuggested: boolean }[];
  } | null;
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
    form: record.parasite?.form,
    product: record.parasite?.product ?? undefined,
    lasts: record.parasite?.lasts ?? undefined,
    targets: record.parasite?.targets.map(({ target }) => target),
    due: record.parasite?.targets &&
      Object.fromEntries(record.parasite.targets.map(({ target, nextDueOn, nextDueSuggested }) => [target, { date: nextDueOn ?? "", suggested: nextDueSuggested }])),
    value: record.weight ? String(record.weight.value) : undefined,
    unit: record.weight?.unit,
    method: record.weight?.method,
  };
}
