/** Minutos que la zona va adelante de UTC en ese instante (México: negativo). */
function offsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - instant.getTime()) / 60000);
}

/**
 * Hora civil («AAAA-MM-DD», «HH:MM») en una zona → instante ISO en UTC.
 * Dos pasadas bastan para los cambios de horario.
 */
export function zonedToUtc(date: string, time: string, timeZone: string): string {
  const guess = new Date(`${date}T${time}:00Z`);
  let instant = new Date(guess.getTime() - offsetMinutes(guess, timeZone) * 60000);
  instant = new Date(guess.getTime() - offsetMinutes(instant, timeZone) * 60000);
  return instant.toISOString();
}

/** Hasta cuánto antes de su hora se entiende que se adelantó, y no que se dio al día siguiente. */
const EARLY_MS = 6 * 60 * 60000;
const DAY_MS = 24 * 60 * 60000;

/**
 * A qué instante se refiere «se la di a las 0:20» en una toma de las 22:00: la
 * persona solo dice la hora, y el día es el más cercano a la toma que ya pasó.
 */
export function givenInstant(dose: { date: string; time: string; timeZone: string }, time: string, now: Date): string {
  const scheduled = Date.parse(zonedToUtc(dose.date, dose.time, dose.timeZone));
  const noon = Date.parse(`${dose.date}T12:00:00Z`);
  const [nearest] = [-1, 0, 1]
    .map((days) => zonedToUtc(new Date(noon + days * DAY_MS).toISOString().slice(0, 10), time, dose.timeZone))
    .filter((instant) => Date.parse(instant) <= now.getTime() && Date.parse(instant) >= scheduled - EARLY_MS)
    .sort((a, b) => Math.abs(Date.parse(a) - scheduled) - Math.abs(Date.parse(b) - scheduled));
  // Ninguno queda: se conserva su día y el servidor dice qué pasa con la hora.
  return nearest ?? zonedToUtc(dose.date, time, dose.timeZone);
}
