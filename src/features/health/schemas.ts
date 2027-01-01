import {
  type CivilDate,
  parseCivilDate,
  toIsoDate,
} from "@/domain/animals/age";
import { isParasiteForm, isParasiteLasts, parasiteTargets } from "@/domain/parasites/parasites";
import { type VaccinePart, vaccineParts } from "@/domain/vaccines/schedule";
import { getMessages } from "@/i18n";
import type { HealthField, HealthFormValues, HealthKind } from "./form-state";

const v = getMessages().health.validation;

const MIN_YEAR = 1900;
/** Topes de peso por unidad (unas 2 toneladas); la base los vuelve a comprobar. */
const MAX_WEIGHT = { kg: 2000, g: 2_000_000, lb: 4409 } as const;
const UNITS = ["kg", "g", "lb"] as const;
const METHODS = ["scale", "vet", "estimate"] as const;
type Precision = "day" | "month" | "year";

export type HealthInput = {
  occurredOn: string;
  precision: Precision;
  note: string | null;
  details: Record<string, string | number | boolean | string[] | null | { target: string; next_due_on: string | null; next_due_suggested: boolean }[]>;
};

export type HealthParse =
  | { ok: true; input: HealthInput }
  | { ok: false; fieldErrors: Partial<Record<HealthField, string>> };

/** Sin caracteres de control; en notas se permiten saltos de línea y tabuladores. */
const hasControl = (text: string, multiline: boolean) =>
  multiline
    ? /[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)
    : /\p{Cc}/u.test(text);

function text(
  raw: string | undefined,
  max: number,
  { required, multiline = false }: { required?: string; multiline?: boolean },
): { value: string | null; error?: string } {
  // Los formularios envían los saltos de línea como \r\n; se guardan como \n.
  const value = (raw ?? "").replace(/\r\n?/g, "\n").trim();
  if (!value)
    return required ? { value: null, error: required } : { value: null };
  if (value.length > max) return { value: null, error: v.tooLong(max) };
  if (hasControl(value, multiline))
    return { value: null, error: v.invalidText };
  return { value };
}

/** Fecha con precisión, normalizada como en la base (mes → día 1; año → 1 de enero). */
function partialDate(
  values: HealthFormValues,
  today: string,
): { date?: string; precision: Precision; error?: string } {
  const precision: Precision =
    values.datePrecision === "month" || values.datePrecision === "year"
      ? values.datePrecision
      : "day";
  let date: string | undefined;
  if (precision === "day") {
    if (!parseCivilDate(values.dateDay))
      return { precision, error: v.dateRequired };
    date = values.dateDay!;
  } else {
    const year = values.dateYear?.trim() ?? "";
    const month = values.dateMonth ?? "";
    if (!/^\d{4}$/.test(year)) return { precision, error: v.yearRequired };
    if (precision === "month" && !/^(0?[1-9]|1[0-2])$/.test(month))
      return { precision, error: v.monthRequired };
    date = `${year}-${precision === "month" ? month.padStart(2, "0") : "01"}-01`;
  }
  if (Number(date.slice(0, 4)) < MIN_YEAR)
    return { precision, error: v.dateTooOld };
  if (date > today) return { precision, error: v.dateFuture };
  return { date, precision };
}

/** Número con punto o coma decimal y hasta 3 decimales. */
function parseWeight(raw: string | undefined): number | null {
  const value = (raw ?? "").trim().replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,3})?$/.test(value)) return null;
  return Number(value);
}

/** Un peso suelto, con las mismas reglas que al registrarlo. */
export function parseWeightField(raw: string, rawUnit: string): { value: number; unit: (typeof UNITS)[number] } | { error: string } {
  const unit = UNITS.find((item) => item === rawUnit) ?? "kg";
  const value = parseWeight(raw);
  if (value === null) return { error: v.valueRequired };
  return value > 0 && value <= MAX_WEIGHT[unit] ? { value, unit } : { error: v.valueRange };
}

/**
 * Convierte lo enviado en los datos de record_health(). `today` es la fecha
 * civil de la persona en su zona horaria; la base vuelve a validar todo.
 */
export function parseHealthForm(
  kind: HealthKind,
  values: HealthFormValues,
  today: CivilDate,
): HealthParse {
  const errors: Partial<Record<HealthField, string>> = {};
  const todayIso = toIsoDate(today);

  const when = partialDate(values, todayIso);
  if (when.error) errors.date = when.error;

  const note = text(values.note, 2000, {
    required: kind === "note" ? v.noteRequired : undefined,
    multiline: true,
  });
  if (note.error) errors.note = note.error;

  const details: HealthInput["details"] = {};

  if (kind === "vaccine") {
    const name = text(values.vaccineName, 80, {
      required: v.vaccineNameRequired,
    });
    if (name.error) errors.vaccineName = name.error;
    const by = text(values.administeredBy, 120, {});
    if (by.error) errors.administeredBy = by.error;

    let next: string | null = null;
    if (values.hasNext) {
      if (!parseCivilDate(values.nextDue)) errors.nextDue = v.nextDueRequired;
      else if (when.date && values.nextDue! <= when.date)
        errors.nextDue = v.nextDueBefore;
      else next = values.nextDue!;
    }
    details.vaccine_name = name.value;
    details.next_due_on = next;
    details.next_due_suggested = next !== null && values.nextSuggested === true;
    details.administered_by = by.value;
    // Sin marcar nada, no se sabe.
    details.components = values.parts?.length ? [...values.parts] : null;
  }

  if (kind === "parasite") {
    const product = text(values.product, 80, {});
    if (product.error) errors.product = product.error;
    const targets = values.targets ?? [];
    if (targets.length === 0) errors.targets = v.targetsRequired;
    details.form = values.form ?? "tablet";
    details.product = product.value;
    details.lasts = targets.includes("fleas_ticks") ? (values.lasts ?? null) : null;
    details.targets = targets.map((target) => {
      const { date, suggested } = values.due?.[target] ?? { date: "", suggested: false };
      if (date && !parseCivilDate(date)) errors.nextDue = v.nextDueInvalid;
      else if (date && when.date && date <= when.date) errors.nextDue = v.nextDueAfterGiven;
      return { target, next_due_on: date || null, next_due_suggested: Boolean(date) && suggested };
    });
  }

  if (kind === "weight") {
    const unit = UNITS.find((item) => item === values.unit) ?? "kg";
    const method = METHODS.find((item) => item === values.method) ?? "scale";
    const value = parseWeight(values.value);
    if (value === null) errors.value = v.valueRequired;
    else if (value <= 0 || value > MAX_WEIGHT[unit])
      errors.value = v.valueRange;
    details.value = value;
    details.unit = unit;
    details.method = method;
  }

  if (Object.keys(errors).length > 0 || !when.date)
    return { ok: false, fieldErrors: errors };
  return {
    ok: true,
    input: {
      occurredOn: when.date,
      precision: when.precision,
      note: note.value,
      details,
    },
  };
}

/** Lee el formulario tal como llegó, sin interpretarlo. */
export function readHealthForm(formData: FormData): HealthFormValues {
  const get = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : undefined;
  };
  return {
    vaccineName: get("vaccine_name"),
    datePrecision: get("date_precision"),
    dateDay: get("date_day"),
    dateMonth: get("date_month"),
    dateYear: get("date_year"),
    hasNext: formData.get("has_next") === "on",
    nextDue: get("next_due"),
    nextSuggested: formData.get("next_suggested") === "on",
    administeredBy: get("administered_by"),
    parts: (Object.keys(vaccineParts) as VaccinePart[]).filter((part) => formData.getAll("components").includes(part)),
    form: isParasiteForm(formData.get("form")) ? (formData.get("form") as HealthFormValues["form"]) : undefined,
    product: get("product"),
    lasts: isParasiteLasts(formData.get("lasts")) ? (formData.get("lasts") as HealthFormValues["lasts"]) : undefined,
    targets: parasiteTargets.filter((target) => formData.getAll("targets").includes(target)),
    due: Object.fromEntries(
      parasiteTargets.map((target) => [target, { date: get(`next_${target}`) ?? "", suggested: formData.get(`suggested_${target}`) === "on" }]),
    ),
    note: get("note"),
    value: get("value"),
    unit: get("unit"),
    method: get("method"),
  };
}
