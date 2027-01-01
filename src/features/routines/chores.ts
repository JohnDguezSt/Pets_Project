import type { FoodKind } from "@/domain/feeding/feeding";
import { byMeal, mealOf } from "@/domain/feeding/feeding";
import type { Moment, RoutineKind } from "@/domain/routines/routines";
import { formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import type { MealsOfDay } from "@/server/feeding";
import type { Routine } from "@/server/routines";
import { petsText } from "./labels";
import { routineView } from "./routine-view";

/** Una rutina o una comida de hoy: no es un cuidado médico y nunca está atrasada. */
export type Chore = {
  key: string;
  art: { kind: RoutineKind } | { food: FoodKind[]; careGroup: string };
  title: string;
  animalIds: string[];
  /** «Thor y Nala». */
  pets: string;
  /** «19:00 · Thor y Nala». */
  detail: string;
  time: string | null;
  done: boolean;
  /** Puede marcarla: es tutor de todas. */
  canMark: boolean;
  target: { routine: string; moment: Moment } | { on: string[]; off: string[]; time: string };
};

type Pet = { id: string; name: string; careGroup: string; canMark: boolean };

/** Lo de hoy con recordatorio, por hora; lo que va a cualquier hora, al final. */
export function buildChores({ routines, meals, animals, today }: { routines: readonly Routine[]; meals: MealsOfDay; animals: readonly Pet[]; today: string }): Chore[] {
  const own = (ids: readonly string[]) => animals.filter((animal) => ids.includes(animal.id));
  const common = (ids: readonly string[], time: string | null) => {
    const pets = own(ids);
    const names = petsText(ids, animals);
    return { animalIds: pets.map((pet) => pet.id), pets: names, detail: [time && formatTime(time), names].filter(Boolean).join(" · "), canMark: pets.every((pet) => pet.canMark) };
  };

  const due = routines
    .filter((routine) => routine.remind && own(routine.animalIds).length > 0)
    .map((routine) => routineView(routine, today))
    .filter((routine) => routine.done || routine.days === 0)
    .flatMap((routine): Chore[] => {
      // Varias veces al día, cada una es la suya.
      const turns = routine.parts.length > 0 ? routine.parts : [{ moment: "day" as const, time: routine.times[0] ?? null, done: routine.done }];
      return turns.map(({ moment, time, done }) => ({
        ...common(routine.animalIds, time),
        key: `${routine.id}-${moment}`,
        art: { kind: routine.kind },
        title: routine.title,
        time,
        done,
        target: { routine: routine.id, moment },
      }));
    });

  const plans = meals.plans.filter((plan) => animals.some((animal) => animal.id === plan.animalId));
  const eaten = [...new Set(plans.flatMap((plan) => plan.times))].sort(byMeal).map((time): Chore => {
    const here = plans.filter((plan) => plan.times.includes(time));
    const ids = here.map((plan) => plan.animalId);
    const marks = meals.marks.filter((mark) => mark.time === time && ids.includes(mark.animalId));
    const given = (animalId: string) => marks.some((mark) => mark.animalId === animalId);
    return {
      ...common(ids, time),
      key: `meal-${time}`,
      art: { food: here[0]!.kinds, careGroup: animals.find((animal) => animal.id === here[0]!.animalId)!.careGroup },
      title: getMessages().routines.meals[mealOf(time)],
      time,
      done: ids.every(given),
      target: {
        time,
        on: here.filter((plan) => !given(plan.animalId)).map((plan) => plan.id),
        // Pudo marcarse antes de cambiar de alimento: la marca es del anterior.
        off: marks.map((mark) => mark.planId),
      },
    };
  });

  return [...eaten, ...due].sort((a, b) => (a.time && b.time ? byMeal(a.time, b.time) : a.time ? -1 : b.time ? 1 : 0) || a.title.localeCompare(b.title, "es-MX"));
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
/** Cuánto sigue ofreciéndose en Inicio después de su hora. */
const GRACE = 120;

/** La que sale en Inicio para marcar: la de ahora o, sin hora cercana, una a cualquier hora. Lo que ya pasó no se reclama. */
export function choreNow(chores: readonly Chore[], now: string): Chore | null {
  const open = chores.filter((chore) => !chore.done && chore.canMark);
  const timed = open.filter((chore) => chore.time && minutes(chore.time) >= minutes(now) - GRACE);
  const soon = timed.find((chore) => minutes(chore.time!) <= minutes(now) + GRACE);
  return soon ?? open.find((chore) => !chore.time) ?? timed[0] ?? null;
}

export const isWalk = ({ art }: Chore) => "kind" in art && art.kind === "walk";

/**
 * El paseo que falta hoy: siempre está a la mano en Inicio, para comenzarlo a cualquier
 * hora (pedido del responsable, 31 dic 2026). Si ya pasó su hora, se ofrece sin decirla.
 */
export function walkNow(chores: readonly Chore[], now: string): Chore | null {
  const open = chores.filter((chore) => isWalk(chore) && !chore.done && chore.canMark);
  const next = open.find((chore) => !chore.time || minutes(chore.time) >= minutes(now) - GRACE);
  const late = open.at(-1);
  return next ?? (late ? { ...late, time: null, detail: late.pets } : null);
}
