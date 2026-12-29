import type { Meal } from "@/domain/feeding/feeding";
import { type Moment, momentsOf, turnOf, type Turn } from "@/domain/routines/routines";
import type { Routine } from "@/server/routines";
import { routineTitle, whenText } from "./labels";

/** Un momento de hoy: la mañana, la tarde o la noche. */
export type Part = { moment: Meal; time: string; done: boolean };
export type RoutineView = Routine &
  Turn & {
    title: string;
    when: string;
    /** Si hoy toca varias veces, cada una; si no, ninguna. */
    parts: Part[];
  };

export function routineView(routine: Routine, today: string): RoutineView {
  const turn = turnOf(routine, today);
  const moments = turn.done || turn.days === 0 ? momentsOf(routine.times) : [];
  const parts = moments.map((moment, index) => ({ moment, time: routine.times[index]!, done: routine.lastDoneOn === today && routine.marked.includes(moment) }));
  return { ...routine, ...turn, title: routineTitle(routine), parts, when: whenText({ ...turn, time: routine.times[0] ?? null, parts }) };
}

/** Como queda al marcarla o desmarcarla, mientras responde el servidor. */
export function markedView(item: RoutineView, moment: Moment, done: boolean): RoutineView {
  const parts = item.parts.map((part) => (moment === "day" || part.moment === moment ? { ...part, done } : part));
  const all = parts.length > 0 ? parts.every((part) => part.done) : done;
  return { ...item, parts, done: all, when: whenText({ done: all, days: all ? item.days : 0, time: item.times[0] ?? null, parts }) };
}

/** Lo de hoy por hora, después lo de hoy a cualquier hora y al final lo que viene. */
export const byTurn = (a: RoutineView, b: RoutineView) => {
  const day = (item: RoutineView) => (item.done ? 0 : item.days);
  return day(a) - day(b) || (a.times[0] ?? "99").localeCompare(b.times[0] ?? "99") || a.title.localeCompare(b.title, "es-MX");
};
