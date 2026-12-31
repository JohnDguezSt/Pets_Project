import { todayIn, toIsoDate } from "@/domain/animals/age";
import { type CastMember, castOf } from "@/features/characters/cast";
import { characterOf } from "@/features/characters/character";
import { getMyTimeZone, listMyAnimals } from "@/server/animals";

/** Los personajes de sus mascotas, por turnos cada día. Quien aún no tiene personaje no sale. */
export async function familyCast(userId: string): Promise<CastMember[]> {
  const [animals, timeZone] = await Promise.all([listMyAnimals(), getMyTimeZone(userId)]);
  return castOf(
    animals.map((animal) => ({ id: animal.id, name: animal.name, character: characterOf(animal) })),
    toIsoDate(todayIn(timeZone)),
  );
}
