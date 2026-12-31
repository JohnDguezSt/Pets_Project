import { diaryPet } from "@/features/diary/diary-pet";
import { listMyAnimals } from "@/server/animals";
import { KeepPets } from "./pets";

/** Lee las mascotas para las ventanas. Lee la sesión: va en <Suspense>. */
export async function WindowPets() {
  return <KeepPets list={(await listMyAnimals()).map(diaryPet)} />;
}
