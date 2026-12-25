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

/**
 * Cuánto cambió respecto al primer peso, sin juzgarlo: «0.9 kg más que en
 * junio». Si no es del mismo año, dice el año; si es del mismo mes, el día.
 */
export function formatWeightChange(first: HealthRecord, last: HealthRecord): string {
  const t = getMessages().health.weightPage;
  const { unit } = last.weight!;
  const change = Number((gramsTo(last.weight!.grams, unit) - gramsTo(first.weight!.grams, unit)).toFixed(unit === "g" ? 0 : 2));
  const about = first.weight!.method === "estimate" || last.weight!.method === "estimate" ? "~" : "";
  const amount = `${about}${number.format(Math.abs(change))} ${getMessages().health.units[unit]}`;
  const date = civil(first.occurredOn);
  const when =
    first.occurredOn.slice(0, 7) === last.occurredOn.slice(0, 7)
      ? t.thanOn(formats.dayMonthLong.format(date))
      : t.thanIn((first.occurredOn.slice(0, 4) === last.occurredOn.slice(0, 4) ? formats.monthLong : formats.monthYear).format(date));
  return change === 0 ? t.same(when) : change > 0 ? t.more(amount, when) : t.less(amount, when);
}

/** Título del registro: el nombre de la vacuna, el peso o «Nota». */
export function recordTitle(record: Pick<HealthRecord, "kind" | "vaccine" | "weight">): string {
  if (record.kind === "vaccine" && record.vaccine) return record.vaccine.name;
  if (record.kind === "weight" && record.weight) return formatWeight(record.weight);
  return getMessages().health.detail.kinds[record.kind];
}
