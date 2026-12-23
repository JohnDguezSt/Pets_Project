import "server-only";
import type { CivilDate } from "@/domain/animals/age";
import { celebrationFor } from "@/domain/celebrations/celebrations";
import { getMyAccount } from "@/server/account";
import type { AnimalSummary } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { listCelebratedMilestones } from "@/server/gallery";
import { type CelebrationItem, celebrationItems, factsOf } from "./model";

/** Festejos de hoy (o recientes), si la persona no los apagó en Cuenta; solo consulta las fotos si hay alguno. */
export async function listCelebrations(animals: AnimalSummary[], today: CivilDate): Promise<CelebrationItem[]> {
  const ids = animals.filter((animal) => celebrationFor(factsOf(animal), today)).map((animal) => animal.id);
  if (ids.length === 0) return [];
  const user = await getCurrentUser();
  if (!user || (await getMyAccount(user.id))?.show_celebrations === false) return [];
  return celebrationItems(animals, today, await listCelebratedMilestones(ids));
}
