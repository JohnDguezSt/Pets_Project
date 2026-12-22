import "server-only";
import type { CivilDate } from "@/domain/animals/age";
import { celebrationFor } from "@/domain/celebrations/celebrations";
import type { AnimalSummary } from "@/server/animals";
import { listCelebratedMilestones } from "@/server/gallery";
import { type CelebrationItem, celebrationItems, factsOf } from "./model";

/** Festejos de hoy (o recientes); solo consulta las fotos si hay alguno. */
export async function listCelebrations(animals: AnimalSummary[], today: CivilDate): Promise<CelebrationItem[]> {
  const ids = animals.filter((animal) => celebrationFor(factsOf(animal), today)).map((animal) => animal.id);
  if (ids.length === 0) return [];
  return celebrationItems(animals, today, await listCelebratedMilestones(ids));
}
