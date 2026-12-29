import { turnOf, type Turn } from "@/domain/routines/routines";
import type { Routine } from "@/server/routines";
import { routineTitle, whenText } from "./labels";

export type RoutineView = Routine & Turn & { title: string; when: string };

export function routineView(routine: Routine, today: string): RoutineView {
  const turn = turnOf(routine, today);
  return { ...routine, ...turn, title: routineTitle(routine), when: whenText({ ...turn, time: routine.time }) };
}

/** Lo de hoy por hora, después lo de hoy a cualquier hora y al final lo que viene. */
export const byTurn = (a: RoutineView, b: RoutineView) => {
  const day = (item: RoutineView) => (item.done ? 0 : item.days);
  return day(a) - day(b) || (a.time ?? "99").localeCompare(b.time ?? "99") || a.title.localeCompare(b.title, "es-MX");
};
