/**
 * Fechas de calendario como texto AAAA-MM-DD (sin hora ni zona): así se
 * guardan y se comparan con `<` y `>`. Los cálculos usan UTC para que el
 * cambio de horario no mueva ningún día.
 */
export type CalendarDate = string;

export function toIso(year: number, month: number, day: number): CalendarDate {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

export function parts(date: CalendarDate) {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return { year, month: month - 1, day };
}

export function isValid(date: string | undefined): date is CalendarDate {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const { year, month, day } = parts(date);
  return toIso(year, month, day) === date;
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  const { year, month, day } = parts(date);
  return toIso(year, month, day + days);
}

/** Mismo día en otro mes; si no existe (31 de abril), el último del mes. */
export function addMonths(date: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = parts(date);
  return withMonth(date, year, month + months, day);
}

export function withMonth(_date: CalendarDate, year: number, month: number, day: number): CalendarDate {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return toIso(year, month, Math.min(day, last));
}

export function clamp(date: CalendarDate, min?: CalendarDate, max?: CalendarDate): CalendarDate {
  if (min && date < min) return min;
  if (max && date > max) return max;
  return date;
}

export function weekday(date: CalendarDate): number {
  const { year, month, day } = parts(date);
  return new Date(Date.UTC(year, month, day)).getUTCDay();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/** «Hoy» según el reloj del dispositivo, si quien lo usa no da otro. */
export function localToday(): CalendarDate {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}
