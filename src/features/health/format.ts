import { type ParasiteForm, type ParasiteTarget, parasiteTargets } from "@/domain/parasites/parasites";
import type { DatePrecision } from "@/domain/animals/age";
import { getMessages, locale } from "@/i18n";
import type { HealthRecord, WeightDetails } from "@/server/health";

/** Fecha civil AAAA-MM-DD como instante en UTC: ninguna zona la mueve de día. */
const civil = (iso: string) => new Date(`${iso}T00:00:00Z`);

const formats = {
  long: new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
  short: new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  dayMonth: new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }),
  monthYear: new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
  dayMonthLong: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }),
  monthLong: new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }),
  month: new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }),
};

/** «12 mar 2026» sin el punto que agrega es-MX a los meses abreviados. */
const noDot = (text: string) => text.replace(/\./g, "");

/**
 * Fecha de un registro según su precisión: «12 de marzo de 2026» (long) o
 * «12 mar 2026» (short); «marzo de 2026»; «En 2024».
 */
export function formatRecordDate(
  iso: string,
  precision: DatePrecision,
  style: "long" | "short" = "long",
): string {
  const t = getMessages().health.dates;
  const date = civil(iso);
  switch (precision) {
    case "day":
      return style === "long"
        ? formats.long.format(date)
        : noDot(formats.short.format(date));
    case "month":
      return formats.monthYear.format(date);
    case "year":
      return t.inYear(iso.slice(0, 4));
  }
}

/** «12 mar 2027», y si la sugirió la app, «12 mar 2027 (sugerida)». */
export function nextDueText({ nextDueOn, nextDueSuggested }: { nextDueOn: string | null; nextDueSuggested: boolean }): string | null {
  if (!nextDueOn) return null;
  const date = formatRecordDate(nextDueOn, "day", "short");
  return nextDueSuggested ? getMessages().health.suggest.tagged(date) : date;
}

/** Fecha dentro del mes del Historial: «12 mar»; si es parcial, la frase completa. */
export function formatDayInMonth(
  iso: string,
  precision: DatePrecision,
): string {
  if (precision === "day") return noDot(formats.dayMonth.format(civil(iso)));
  const t = getMessages().health.dates;
  return precision === "month" ? t.noDay : t.inYearApprox(iso.slice(0, 4));
}

/** Encabezado del grupo en el Historial: «Diciembre de 2026», o solo el año si la fecha es del año. */
export function historyGroup(
  iso: string,
  precision: DatePrecision,
): { key: string; label: string } {
  if (precision === "year")
    return { key: iso.slice(0, 4), label: iso.slice(0, 4) };
  const label = formats.monthYear.format(civil(iso));
  return {
    key: iso.slice(0, 7),
    label: label.charAt(0).toUpperCase() + label.slice(1),
  };
}

/** Mes corto para el eje de la gráfica: «jun». */
export function formatAxisMonth(iso: string): string {
  return noDot(formats.month.format(civil(iso)));
}

/** «en 5 días», «en 3 meses», «hoy», «mañana». */
export function formatUntil(iso: string, today: string): string {
  const t = getMessages().health.dates;
  const days = Math.round(
    (civil(iso).getTime() - civil(today).getTime()) / 86_400_000,
  );
  if (days === 0) return t.today;
  if (days === 1) return t.tomorrow;
  if (days < 14) return t.inDays(days);
  if (days < 45) return t.inWeeks(Math.round(days / 7));
  const months = Math.round(days / 30.44);
  return months < 12
    ? t.inMonths(months)
    : t.inYears(Math.round(days / 365.25));
}

const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });

/** «24.5 kg»; con «~» delante si fue aproximado. */
export function formatWeight(
  weight: Pick<WeightDetails, "value" | "unit" | "method">,
): string {
  const units = getMessages().health.units;
  return `${weight.method === "estimate" ? "~" : ""}${number.format(weight.value)} ${units[weight.unit]}`;
}

/** Valor en la unidad pedida a partir de los gramos. */
export function gramsTo(grams: number, unit: WeightDetails["unit"]): number {
  return unit === "kg"
    ? grams / 1000
    : unit === "lb"
      ? grams / 453.59237
      : grams;
}

/** Cuánto cambió entre dos pesos, en la unidad del segundo. */
export function weightChange(from: HealthRecord, to: HealthRecord): { value: number; signed: string; amount: string } {
  const { unit } = to.weight!;
  const value = Number((gramsTo(to.weight!.grams, unit) - gramsTo(from.weight!.grams, unit)).toFixed(unit === "g" ? 0 : 2));
  const text = number.format(Math.abs(value));
  return {
    value,
    signed: value === 0 ? text : `${value > 0 ? "+" : "−"}${text}`,
    amount: `${from.weight!.method === "estimate" || to.weight!.method === "estimate" ? "~" : ""}${text} ${getMessages().health.units[unit]}`,
  };
}

/** «Lombrices, pulgas y garrapatas», siempre en el mismo orden. */
export function targetsText(targets: readonly { target: ParasiteTarget }[], capital = true): string {
  const words = getMessages().health.parasites.targetWords;
  const found = parasiteTargets.filter((target) => targets.some((item) => item.target === target)).flatMap((target) => words[target]);
  const text = new Intl.ListFormat(locale, { type: "conjunction" }).format(found);
  return capital ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : text;
}

/** Lo que le toca primero, de una vacuna o de una desparasitación. */
export function nextDueOf(record: Pick<HealthRecord, "vaccine" | "parasite">): { nextDueOn: string | null; nextDueSuggested: boolean } | null {
  if (record.vaccine) return record.vaccine;
  return record.parasite?.targets.filter((item) => item.nextDueOn).toSorted((a, b) => a.nextDueOn!.localeCompare(b.nextDueOn!))[0] ?? null;
}

/** «Pastilla» o «Pastilla, NombreDeCaja». */
export const givenText = ({ form, product }: { form: ParasiteForm; product: string | null }) =>
  [getMessages().health.parasites.formNames[form], product].filter(Boolean).join(", ");

/** El de su ventana: ahí contra qué protege va en sus renglones, y el título largo tapaba al personaje. */
export const windowTitle = (record: Parameters<typeof recordTitle>[0]): string =>
  record.parasite ? getMessages().health.parasites.formNames[record.parasite.form] : recordTitle(record);

/** Título del registro: el nombre de la vacuna, el peso o «Nota». */
export function recordTitle(record: Pick<HealthRecord, "kind" | "vaccine" | "weight" | "parasite">): string {
  if (record.kind === "vaccine" && record.vaccine) return record.vaccine.name;
  if (record.kind === "parasite" && record.parasite) return targetsText(record.parasite.targets);
  if (record.kind === "weight" && record.weight) return formatWeight(record.weight);
  return getMessages().health.detail.kinds[record.kind];
}
