import "server-only";
import type { RemindersData } from "@/features/agenda/reminders";
import { listMealsToRemind } from "@/server/feeding";
import { listRoutines } from "@/server/routines";
import { buildChores, type Chore } from "./chores";

/** Las rutinas y comidas de hoy de todas sus mascotas, para la Agenda e Inicio. */
export async function loadChores({ animals, today, timeZone }: Pick<RemindersData, "animals" | "today" | "timeZone">): Promise<Chore[]> {
  if (animals.length === 0) return [];
  const [routines, meals] = await Promise.all([listRoutines(timeZone), listMealsToRemind(today)]);
  return buildChores({ routines, meals, animals, today });
}
