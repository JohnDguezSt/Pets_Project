import { type Meal } from "@/domain/feeding/feeding";
import type { Rhythm, RoutineKind } from "@/domain/routines/routines";
import { formatDayMonth, formatTime, joinList } from "@/features/treatments/format";
import { getMessages } from "@/i18n";

const t = getMessages().routines;

export const routineTitle = ({ kind, name }: { kind: RoutineKind; name: string | null }): string => (kind === "other" && name ? name : t.kinds[kind]);

/** «cada 4 semanas»; «los lunes y jueves»; «de lunes a viernes». */
export function rhythmText(rhythm: Rhythm): string {
  if (rhythm.schedule === "daily") return t.daily;
  if (rhythm.schedule === "every") return t.every(rhythm.count, rhythm.unit);
  const days = rhythm.weekdays.toSorted((a, b) => a - b).join("");
  if (days === "1234567") return t.daily;
  if (days === "12345") return t.workdays;
  if (days === "67") return t.weekends;
  return t.on(joinList([...days].map((day) => t.dayNames[Number(day) - 1]!)));
}

/** «en la mañana»; «mañana y noche»; sin ninguno, «a cualquier hora». */
export const momentsText = (moments: readonly Meal[]) =>
  moments.length === 0 ? t.anytime : moments.length === 1 ? t.moment[moments[0]!] : joinList(moments.map((moment) => t.moments[moment]));

export const dayText = (day: string, today: string) => (day === today ? t.fromToday : t.fromDay(formatDayMonth(day)));

/** Debajo de su nombre: «Hoy, 8:00», «1 de 2», «Mañana», «En 9 días», «Hecho». */
export function whenText({ done, days, time, parts }: { done: boolean; days: number; time: string | null; parts: readonly { done: boolean }[] }): string {
  if (done) return t.done;
  if (parts.length > 0) return t.partsDone(parts.filter((part) => part.done).length, parts.length);
  if (days === 0) return time ? t.todayAt(formatTime(time)) : t.today;
  return days === 1 ? getMessages().agenda.chip.tomorrow : getMessages().agenda.chip.inDays(days);
}

/** «Thor y Nala»; «Todas» si son varias y van todas. */
export function petsText(ids: readonly string[], pets: readonly { id: string; name: string }[]): string {
  const names = pets.filter((pet) => ids.includes(pet.id)).map((pet) => pet.name);
  return names.length > 1 && names.length === pets.length && names.length > 2 ? t.everyone : joinList(names);
}
