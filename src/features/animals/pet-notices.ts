import { isPassedVisit, type Reminder } from "@/features/agenda/reminders";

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
