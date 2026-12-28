import { isPassedVisit, type Reminder } from "@/features/agenda/reminders";

/** Cuándo toca de verdad: el momento al que se pospuso o el suyo; sin hora, al inicio del día. */
const moment = (item: Reminder) =>
  item.snoozed
    ? `${item.snoozed.date} ${item.snoozed.time}`
    : `${item.day} ${item.kind === "dose" ? item.times[0] : item.kind === "visit" ? (item.visit.time ?? "") : ""}`;

/**
 * Qué tan urgente es, de 0 a 4: una toma de hoy cuya hora ya pasó; una de días
 * anteriores; una vacuna atrasada; lo que viene, y al final una cita que ya
 * pasó, que solo espera que cuenten cómo les fue.
 */
function rank(item: Reminder): number {
  if (isPassedVisit(item)) return 4;
  if (item.snoozed) return 3;
  if (item.kind === "dose") return item.late ? 0 : item.days < 0 ? 1 : 3;
  return item.days < 0 ? 2 : 3;
}

/**
 * «Lo que sigue» y lo que viene después, de lo pendiente. Lo primero lo decide
 * la urgencia; lo demás conserva el orden de la Agenda.
 */
export function nextUp(reminders: readonly Reminder[]): { next: Reminder | null; after: Reminder[]; total: number } {
  const pending = reminders.filter((item) => item.state === "pending" && !item.repeat);
  const next = pending.reduce<Reminder | null>(
    (best, item) => (!best || rank(item) < rank(best) || (rank(item) === rank(best) && moment(item) < moment(best)) ? item : best),
    null,
  );
  return { next, after: pending.filter((item) => item !== next), total: pending.length };
}
