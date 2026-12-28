import { isLate, isPassedVisit, type Reminder } from "@/features/agenda/reminders";

/** Por mascota, si algo le toca hoy o ya se le pasó. Quien no tiene nada no aparece. */
export type PetNotices = Readonly<Record<string, "today" | "late" | undefined>>;

export function petNotices(reminders: readonly Reminder[]): PetNotices {
  const notices: Record<string, "today" | "late"> = {};
  for (const item of reminders) {
    const { animalId, state, repeat, days } = item;
    if (state !== "pending" || repeat || days > 0 || isPassedVisit(item)) continue;
    if (days < 0) notices[animalId] = "late";
    else notices[animalId] ??= "today";
  }
  return notices;
}

/** Cuántos cuidados se pasaron y cuántos tocan hoy, entre todas; cuenta lo mismo que la Agenda. */
export function countCares(reminders: readonly Reminder[]): { late: number; today: number } {
  const pending = reminders.filter((item) => item.state === "pending" && !item.repeat);
  return { late: pending.filter(isLate).length, today: pending.filter((item) => item.days === 0).length };
}
