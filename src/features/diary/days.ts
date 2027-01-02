import { todayIn, toIsoDate } from "@/domain/animals/age";
import { mealOf } from "@/domain/feeding/feeding";
import { type RoutineKind, routineKind } from "@/domain/routines/routines";
import { minutesOf } from "@/domain/walks/walks";
import { routineTitle } from "@/features/routines/labels";
import { formatTime, joinList, localParts } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import type { ChoreDone, MealDone } from "@/server/activity";
import type { Walk } from "@/server/walks";

/** Algo que se hizo un día, como se lee en su ventana. */
export type Done = {
  key: string;
  type: "walk" | "meal" | "chore";
  /** Solo las rutinas: su dibujo. */
  kind?: RoutineKind;
  named?: boolean;
  title: string;
  sub: string;
  value: string;
  /** Solo los paseos. */
  minutes?: number;
  /** «HH:MM», para ordenar. */
  at: string;
};

/** Lo de cada día (AAAA-MM-DD), en el orden en que pasó. */
export function doneByDay({
  animalId,
  walks,
  meals,
  chores,
  pets,
  timeZone,
}: {
  animalId: string;
  walks: readonly Walk[];
  meals: readonly MealDone[];
  chores: readonly ChoreDone[];
  pets: readonly { id: string; name: string }[];
  timeZone: string;
}): Map<string, Done[]> {
  const t = getMessages().diary.day;
  const days = new Map<string, Done[]>();
  const add = (day: string, done: Done) => days.set(day, [...(days.get(day) ?? []), done]);
  for (const walk of walks) {
    const { date, time } = localParts(walk.startedAt, timeZone);
    const others = pets.filter((pet) => pet.id !== animalId && walk.animalIds.includes(pet.id)).map((pet) => pet.name);
    const minutes = minutesOf(walk.seconds);
    add(date, {
      key: walk.id,
      type: "walk",
      title: others.length > 0 ? t.walkWith(joinList(others)) : t.walk,
      sub: formatTime(time),
      value: t.minutes(minutes),
      minutes,
      at: time,
    });
  }
  // Aquí los días solo traen paseos cronometrados.
  const timed = new Map([...days].map(([day, list]) => [day, list.length]));
  for (const meal of meals) {
    add(meal.day, {
      key: `meal-${meal.day}-${meal.time}`,
      type: "meal",
      title: getMessages().routines.meals[mealOf(meal.time)],
      sub: [meal.food, meal.portion].filter(Boolean).join(", "),
      value: formatTime(meal.time),
      at: meal.time,
    });
  }
  // Un paseo cronometrado deja marcada su rutina: esa marca ya está contada, con su duración.
  for (const chore of chores) {
    const kind = routineKind(chore.kind);
    const left = kind === "walk" ? (timed.get(chore.day) ?? 0) : 0;
    if (left > 0) {
      timed.set(chore.day, left - 1);
      continue;
    }
    const marked = localParts(chore.markedAt, timeZone);
    // Si se marcó otro día, su hora no dice cuándo pasó.
    const time = toIsoDate(todayIn(timeZone, new Date(chore.markedAt))) === chore.day ? marked.time : null;
    // Un paseo marcado de un toque también es un paseo, aunque no se sepa cuánto duró.
    const walk = kind === "walk";
    add(chore.day, {
      key: `chore-${chore.day}-${chore.moment}-${chore.markedAt}`,
      type: walk ? "walk" : "chore",
      kind,
      named: Boolean(chore.name),
      title: walk ? t.walk : routineTitle({ kind, name: chore.name }),
      sub: walk ? t.untimed : t.chore,
      value: time ? formatTime(time) : "",
      at: time ?? "99:99",
    });
  }
  for (const list of days.values()) list.sort((a, b) => a.at.localeCompare(b.at));
  return days;
}
