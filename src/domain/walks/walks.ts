/** Lo que acepta la base: de un segundo a un día. */
export const WALK_MAX_SECONDS = 86_400;
export const WALK_MAX_MINUTES = WALK_MAX_SECONDS / 60;
/** Lo que se propone al anotar uno que ya pasó, y de cuánto en cuánto se cambia. */
export const WALK_USUAL_MINUTES = 30;
export const WALK_STEP_MINUTES = 5;

/**
 * El cronómetro no cuenta segundos: guarda cuándo empezó a correr y lo que ya
 * llevaba. Así el tiempo es exacto aunque el teléfono se bloquee o se cierre la app.
 */
export type Stopwatch = {
  /** Milisegundos caminados antes de la última pausa. */
  before: number;
  /** Desde cuándo corre; null, en pausa. */
  since: number | null;
};

export const walkedMs = ({ before, since }: Stopwatch, now: number): number => before + (since === null ? 0 : Math.max(0, now - since));
/** Entre uno y el máximo, que es lo que se puede guardar. */
export const walkedSeconds = (watch: Stopwatch, now: number): number => clampSeconds(Math.floor(walkedMs(watch, now) / 1000));
export const clampSeconds = (seconds: number): number => Math.min(WALK_MAX_SECONDS, Math.max(1, Math.round(seconds)));
export const pause = (watch: Stopwatch, now: number): Stopwatch => ({ before: walkedMs(watch, now), since: null });
export const resume = (watch: Stopwatch, now: number): Stopwatch => (watch.since === null ? { ...watch, since: now } : watch);

/** «24:18»; pasada la hora, «1:24:18». */
export function clockText(seconds: number): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours > 0 ? `${hours}:${two(minutes)}` : minutes}:${two(seconds % 60)}`;
}

export const minutesOf = (seconds: number): number => Math.max(1, Math.round(seconds / 60));
