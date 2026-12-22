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
