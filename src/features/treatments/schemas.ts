import { getMessages } from "@/i18n";

/*
 * Reglas del formulario «Tratamiento» (maqueta, sección 16). Se usan en el
 * navegador (al pasar de paso) y en el servidor (antes de llamar a la base),
 * que vuelve a validarlo todo en preview_treatment() y create_treatment().
 */

export const SCHEDULES = ["interval", "times_per_day", "weekdays"] as const;
export type Schedule = (typeof SCHEDULES)[number];
export const UNITS = ["tablet", "capsule", "ml", "drops", "application", "other"] as const;
export const ROUTES = ["oral", "topical", "ophthalmic", "otic", "injectable", "other"] as const;
export const INTERVALS = [1, 2, 3, 4, 6, 8, 12, 24, 48, 72] as const;
export const MAX_DAYS = 180;

/** Lo que la persona escribió, para volver a mostrarlo. */
export type TreatmentFormValues = {
  medication?: string;
  instructions?: string;
  prescribedBy?: string;
  doseAmount?: string;
  doseUnit?: string;
  doseUnitOther?: string;
  route?: string;
  schedule?: string;
  intervalHours?: string;
  firstTime?: string;
  times?: string[];
  weekdays?: string[];
  startsOn?: string;
  untilMode?: string;
  durationDays?: string;
  endsOn?: string;
};

export type TreatmentField =
  | "medication"
  | "instructions"
  | "prescribedBy"
  | "doseAmount"
  | "doseUnitOther"
  | "times"
  | "weekdays"
  | "startsOn"
  | "end";

/** Paso donde vive cada campo, para volver a él si tiene error. */
export const stepOf: Record<TreatmentField, number> = {
  medication: 1,
  instructions: 1,
  prescribedBy: 1,
  doseAmount: 2,
  doseUnitOther: 2,
  times: 3,
  weekdays: 3,
  startsOn: 4,
  end: 4,
};

/** Datos para preview_treatment() / create_treatment(). */
export type TreatmentInput = {
  medication: string;
  instructions: string | null;
  prescribed_by: string | null;
  dose_amount: number;
  dose_unit: (typeof UNITS)[number];
  dose_unit_other: string | null;
  route: (typeof ROUTES)[number] | null;
  schedule: Schedule;
  interval_hours: number | null;
  first_time: string | null;
  times: string[] | null;
  weekdays: number[] | null;
  starts_on: string;
  duration_days: number | null;
  ends_on: string | null;
};

export type TreatmentParse =
  | { ok: true; input: TreatmentInput }
  | { ok: false; fieldErrors: Partial<Record<TreatmentField, string>> };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const hasControl = (text: string, multiline: boolean) =>
  multiline ? /[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text) : /\p{Cc}/u.test(text);

function text(raw: string | undefined, max: number, opts: { required?: string; multiline?: boolean } = {}) {
  const v = getMessages().treatments.validation;
  const value = (raw ?? "").replace(/\r\n?/g, "\n").trim();
  if (!value) return opts.required ? { value: null, error: opts.required } : { value: null };
  if (value.length > max) return { value: null, error: v.tooLong(max) };
  if (hasControl(value, opts.multiline ?? false)) return { value: null, error: v.invalidText };
  return { value };
}

/** Suma días a una fecha civil AAAA-MM-DD. */
export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Horas «HH:MM» de cada N horas a partir de la primera (solo si N divide el día). */
export function intervalTimes(first: string, hours: number): string[] {
  if (!TIME.test(first) || hours > 24) return TIME.test(first) ? [first] : [];
  const [h = 0, m = 0] = first.split(":").map(Number);
  const out = Array.from({ length: 24 / hours }, (_, n) => {
    const minutes = (h * 60 + m + n * hours * 60) % (24 * 60);
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });
  return [...new Set(out)].sort();
}

/** Horas propuestas para N tomas al día: de 8:00 en adelante, repartidas. */
export function defaultTimes(count: number): string[] {
  const presets: Record<number, string[]> = {
    1: ["08:00"],
    2: ["08:00", "20:00"],
    3: ["08:00", "14:00", "20:00"],
    4: ["08:00", "12:00", "16:00", "20:00"],
  };
  if (presets[count]) return presets[count];
  const step = Math.max(1, Math.floor(24 / count));
  return intervalTimes("08:00", step).slice(0, count).sort();
}

/**
 * Valida y convierte lo enviado. `today` es la fecha civil de la persona
 * (AAAA-MM-DD). Solo valida hasta el paso `upTo` (1 a 4) si se indica.
 */
export function parseTreatmentForm(values: TreatmentFormValues, today: string, upTo = 4): TreatmentParse {
  const v = getMessages().treatments.validation;
  const errors: Partial<Record<TreatmentField, string>> = {};

  // Paso 1
  const medication = text(values.medication, 120, { required: v.medicationRequired });
  if (medication.error) errors.medication = medication.error;
  const instructions = text(values.instructions, 2000, { multiline: true });
  if (instructions.error) errors.instructions = instructions.error;
  const prescribedBy = text(values.prescribedBy, 120);
  if (prescribedBy.error) errors.prescribedBy = prescribedBy.error;

  // Paso 2
  const rawAmount = (values.doseAmount ?? "").trim().replace(",", ".");
  let doseAmount = Number.NaN;
  if (upTo >= 2) {
    if (!/^\d{1,5}(\.\d{1,3})?$/.test(rawAmount)) errors.doseAmount = v.doseRequired;
    else if ((doseAmount = Number(rawAmount)) <= 0 || doseAmount > 10000) errors.doseAmount = v.doseRange;
  }
  const doseUnit = UNITS.find((unit) => unit === values.doseUnit) ?? "tablet";
  const unitOther = doseUnit === "other" ? text(values.doseUnitOther, 30, { required: v.unitOtherRequired }) : { value: null };
  if (upTo >= 2 && unitOther.error) errors.doseUnitOther = unitOther.error;
  const route = ROUTES.find((item) => item === values.route) ?? null;

  // Paso 3
  const schedule = SCHEDULES.find((item) => item === values.schedule) ?? "interval";
  const interval = INTERVALS.find((item) => String(item) === values.intervalHours) ?? 12;
  const first = values.firstTime && TIME.test(values.firstTime) ? values.firstTime : null;
  const times = [...new Set((values.times ?? []).filter((time) => TIME.test(time)))].sort();
  const weekdays = [...new Set((values.weekdays ?? []).map(Number).filter((day) => day >= 1 && day <= 7))].sort();
  if (upTo >= 3) {
    const invalidTime = (values.times ?? []).some((time) => !TIME.test(time));
    if (schedule === "interval" ? !first || invalidTime : times.length === 0 || invalidTime) {
      errors.times = v.timeRequired;
    } else if (times.length > 24) errors.times = v.timesMax;
    if (schedule === "weekdays" && weekdays.length === 0) errors.weekdays = v.weekdaysRequired;
  }

  // Paso 4
  const startsOn = values.startsOn && ISO_DATE.test(values.startsOn) ? values.startsOn : null;
  const untilDays = values.untilMode !== "date";
  const days = Number(values.durationDays);
  const endsOn = values.endsOn && ISO_DATE.test(values.endsOn) ? values.endsOn : null;
  if (upTo >= 4) {
    if (!startsOn) errors.startsOn = v.startRequired;
    else if (startsOn < addDays(today, -30)) errors.startsOn = v.startTooOld;
    else if (startsOn > addDays(today, 365)) errors.startsOn = v.startTooFar;
    if (untilDays) {
      if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) errors.end = v.tooLongPeriod;
    } else if (!endsOn) errors.end = v.endRequired;
    else if (startsOn && endsOn < startsOn) errors.end = v.endBeforeStart;
    else if (startsOn && endsOn > addDays(startsOn, MAX_DAYS - 1)) errors.end = v.tooLongPeriod;
  }

  if (Object.keys(errors).length > 0 || upTo < 4 || !medication.value || !startsOn) return { ok: false, fieldErrors: errors };
  return {
    ok: true,
    input: {
      medication: medication.value,
      instructions: instructions.value,
      prescribed_by: prescribedBy.value,
      dose_amount: doseAmount,
      dose_unit: doseUnit,
      dose_unit_other: unitOther.value,
      route,
      schedule,
      interval_hours: schedule === "interval" ? interval : null,
      first_time: schedule === "interval" ? first : (times[0] ?? null),
      times: schedule !== "interval" ? times : interval > 24 || times.length === 0 ? null : times,
      weekdays: schedule === "weekdays" ? weekdays : null,
      starts_on: startsOn,
      duration_days: untilDays ? days : null,
      ends_on: untilDays ? null : endsOn,
    },
  };
}

/**
 * Tomas por día (horas locales) de un horario, para verlas mientras se llena el
 * formulario. Misma cuenta que private.treatment_slots(), que es la que manda al
 * activar. Null si el horario aún no está completo.
 */
export function slotsByDay(values: TreatmentFormValues, today: string): [date: string, times: string[]][] | null {
  // El nombre y la cantidad no cambian las horas.
  const parsed = parseTreatmentForm({ ...values, medication: "-", instructions: "", prescribedBy: "", doseAmount: "1", doseUnit: "tablet" }, today);
  if (!parsed.ok) return null;
  const { input } = parsed;
  const first = input.first_time ?? "00:00";
  const times = input.times ?? [first];
  const step = input.schedule === "interval" && (input.interval_hours ?? 0) > 24 ? input.interval_hours! / 24 : 1;
  const from = `${input.starts_on}T${first}`;
  const before = input.duration_days ? `${addDays(input.starts_on, input.duration_days)}T${first}` : `${addDays(input.ends_on!, 1)}T00:00`;
  const days: [string, string[]][] = [];
  for (let date = input.starts_on; `${date}T00:00` < before; date = addDays(date, step)) {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
    if (input.weekdays && !input.weekdays.includes(weekday)) continue;
    const list = times.filter((time) => `${date}T${time}` >= from && `${date}T${time}` < before);
    if (list.length > 0) days.push([date, list]);
  }
  return days;
}

/** Lee el formulario tal como llegó, sin interpretarlo. */
export function readTreatmentForm(formData: FormData): TreatmentFormValues {
  const get = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : undefined;
  };
  const all = (name: string) => formData.getAll(name).filter((value): value is string => typeof value === "string");
  return {
    medication: get("medication"),
    instructions: get("instructions"),
    prescribedBy: get("prescribed_by"),
    doseAmount: get("dose_amount"),
    doseUnit: get("dose_unit"),
    doseUnitOther: get("dose_unit_other"),
    route: get("route"),
    schedule: get("schedule"),
    intervalHours: get("interval_hours"),
    firstTime: get("first_time"),
    times: all("times"),
    weekdays: all("weekdays"),
    startsOn: get("starts_on"),
    untilMode: get("until_mode"),
    durationDays: get("duration_days"),
    endsOn: get("ends_on"),
  };
}
