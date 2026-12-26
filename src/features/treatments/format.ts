import { getMessages, locale } from "@/i18n";

const t = () => getMessages().treatments;

/** «08:00» → «8:00». */
export function formatTime(hhmm: string): string {
  const [hours, minutes] = hhmm.split(":");
  return `${Number(hours)}:${minutes}`;
}

/** «8:00 y 20:00»; «8:00, 14:00 y 20:00». */
export function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`;
}

/** Cantidad con decimales a lo más 3, con punto (como se capturó). */
const amountText = (amount: number) => String(Number(amount.toFixed(3)));

/** «1 tableta», «2.5 ml», «3 gotas», «1 sobre». */
export function formatDose(amount: number, unit: string, other: string | null): string {
  const text = amountText(amount);
  if (unit === "other") return `${text} ${other ?? ""}`.trim();
  const [one, many] = t().unitsLower[unit] ?? ["", ""];
  return `${text} ${amount === 1 ? one : many}`;
}

const noDot = (text: string) => text.replace(/\./g, "");

/** Fecha civil AAAA-MM-DD como instante en UTC: ninguna zona la mueve de día. */
const civil = (iso: string) => new Date(`${iso}T00:00:00Z`);

const dayMonth = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" });
const dayMonthShort = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
const dayShort = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const dayLong = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const dateShort = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** «18 de diciembre». */
export const formatDayMonth = (iso: string) => dayMonth.format(civil(iso));
/** «18 dic». */
export const formatDayMonthShort = (iso: string) => noDot(dayMonthShort.format(civil(iso)));
/** «vie 18 dic». */
export const formatDayShort = (iso: string) => noDot(dayShort.format(civil(iso))).replace(",", "");
/** «jueves 24 de diciembre». */
export const formatDayLong = (iso: string) => dayLong.format(civil(iso)).replace(",", "");
/** «24 dic 2026». */
export const formatDateShort = (iso: string) => noDot(dateShort.format(civil(iso)));

/** Fecha civil y hora local («AAAA-MM-DD», «HH:MM») de un instante en una zona. */
export function localParts(instant: string | Date, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(typeof instant === "string" ? new Date(instant) : instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** «del 18 al 24 de diciembre», «del 28 de diciembre al 3 de enero», «el 18 de diciembre». */
export function formatRange(fromIso: string, toIso: string): string {
  if (fromIso === toIso) return `el ${formatDayMonth(fromIso)}`;
  const sameMonth = fromIso.slice(0, 7) === toIso.slice(0, 7);
  const from = sameMonth ? String(Number(fromIso.slice(8, 10))) : formatDayMonth(fromIso);
  const sameYear = fromIso.slice(0, 4) === toIso.slice(0, 4);
  const to = formatDayMonth(toIso) + (sameYear ? "" : ` de ${toIso.slice(0, 4)}`);
  return `del ${from} al ${to}`;
}

export type ScheduleLike = {
  doseAmount: number;
  doseUnit: string;
  doseUnitOther: string | null;
  schedule: "interval" | "times_per_day" | "weekdays";
  intervalHours: number | null;
  times: readonly string[];
  weekdays: readonly number[] | null;
};

/** «1 tableta cada 12 horas, a las 8:00 y 20:00»; «3 gotas los lunes y jueves, a las 9:00». */
export const formatSchedule = (item: ScheduleLike): string =>
  `${formatDose(item.doseAmount, item.doseUnit, item.doseUnitOther)} ${formatFrequency(item)}`;

type Frequency = Pick<ScheduleLike, "schedule" | "intervalHours" | "times" | "weekdays">;

/** «cada 12 horas»; «los lunes y jueves»; «3 veces al día». */
export function formatEvery(item: Frequency): string {
  if (item.schedule === "interval") {
    const hours = item.intervalHours ?? 24;
    return hours === 24 ? "una vez al día" : hours === 48 ? "cada 2 días" : hours === 72 ? "cada 3 días" : `cada ${hours} ${hours === 1 ? "hora" : "horas"}`;
  }
  if (item.schedule === "weekdays")
    return `los ${joinList((item.weekdays ?? []).map((day) => (t().weekdayNames[day - 1] ?? "").toLowerCase()))}`;
  const n = item.times.length;
  return n === 1 ? "una vez al día" : `${n} veces al día`;
}

/** «cada 12 horas, a las 8:00 y 20:00»; «los lunes y jueves, a las 9:00». */
export function formatFrequency(item: Frequency): string {
  const at = item.times.length === 1 && item.times[0]?.startsWith("01:") ? "a la" : "a las";
  return `${formatEvery(item)}, ${at} ${joinList(item.times.map(formatTime))}`;
}

type Period = { startsAtLocal: string; endsBeforeLocal: string; durationDays: number | null };

/**
 * Último día civil del periodo. «Por días» termina N días después de la
 * primera toma (a esa hora), así que el último día es inicio + N − 1;
 * «hasta una fecha» termina a la medianoche siguiente a esa fecha.
 */
export function lastCivilDay(item: Period): string {
  const date = new Date(`${item.endsBeforeLocal.slice(0, 10)}T00:00:00Z`);
  if (item.durationDays !== null) {
    const start = new Date(`${item.startsAtLocal.slice(0, 10)}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() + item.durationDays - 1);
    return start.toISOString().slice(0, 10);
  }
  if (item.endsBeforeLocal.slice(11, 16) === "00:00") date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** Tomas que cuentan para el avance: las programadas menos las canceladas. */
export const plannedDoses = (item: { doseCount: number; cancelled: number }) => Math.max(item.doseCount - item.cancelled, 0);

/** «6 de 14 tomas · 1 omitida · termina el jue 24 dic». */
export function progressText(
  item: Period & { status: string; given: number; skipped: number; doseCount: number; cancelled: number; finishedAt: string | null; timeZone: string },
  today: string,
): string {
  const care = t().care;
  const parts = [care.progress(item.given, plannedDoses(item))];
  if (item.skipped > 0) parts.push(care.skipped(item.skipped));
  const last = lastCivilDay(item);
  if (item.status === "finished" && item.finishedAt) parts.push(care.finishedEarly(formatDayShort(localParts(item.finishedAt, item.timeZone).date)));
  else parts.push(last < today ? care.endedOn(formatDayShort(last)) : care.endsOn(formatDayShort(last)));
  return parts.join(" · ");
}
