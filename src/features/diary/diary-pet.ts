import { characterOf, type PetLooks } from "@/features/characters/character";
import type { DiaryPet } from "./DiaryScene";
import { faceOf } from "./Face";

export const diaryPet = (animal: PetLooks & { id: string; name: string; careGroup: string; sex: string | null }): DiaryPet => ({
  id: animal.id,
  name: animal.name,
  sex: animal.sex,
  careGroup: animal.careGroup,
  character: characterOf(animal),
  face: faceOf(animal),
});
