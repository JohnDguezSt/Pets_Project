import "server-only";
import { type CivilDate, parseCivilDate } from "@/domain/animals/age";
import { anniversaryToday } from "@/domain/animals/remembrance";
import { getMyAccount } from "@/server/account";
import { listMyPastAnimals } from "@/server/animals";

/**
 * Aniversarios de hoy de quienes fallecieron, solo si la persona los pidió en
 * Avisos y si se sabe el día exacto: con solo el mes o el año no se inventa.
 */
export async function listAnniversaries(userId: string, today: CivilDate): Promise<{ id: string; name: string; years: number }[]> {
  if (!(await getMyAccount(userId))?.show_remembrances) return [];
  return (await listMyPastAnimals()).flatMap((animal) => {
    const died = animal.deceasedPrecision === "day" ? parseCivilDate(animal.deceasedOn) : null;
    const years = died && anniversaryToday(died, today);
    return years ? [{ id: animal.id, name: animal.name, years }] : [];
  });
}
