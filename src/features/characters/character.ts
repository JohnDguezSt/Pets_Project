import { characterName, DOG_LOOKS, lookOf, standInName, type Looks } from "@/domain/animals/character";
import { isPetColor } from "@/domain/animals/color";
import { characterImages } from "./images";

/** De una mascota guardada, lo que decide su personaje. */
export type PetLooks = { careGroup: string; breed: string | null; color: string | null; looksLike: string | null };

export const isDog = (careGroup: string) => careGroup === "perros";

const looksOf = ({ careGroup, breed, color, looksLike }: PetLooks): Looks => ({
  dog: isDog(careGroup),
  breed,
  looksLike,
  color: isPetColor(color) ? color : null,
});

/** Nombre de la imagen, o null si faltan datos o si todavía no existe ni hay otra que la supla. */
export function readyCharacter(looks: Looks): string | null {
  return [characterName(looks), standInName(looks)].find((name) => name && name in characterImages) ?? null;
}

/** Los tipos que ya tienen alguna imagen propia: los demás no se ofrecen, porque se verían repetidos. */
export const offeredLooks = DOG_LOOKS.filter((look) => Object.keys(characterImages).some((name) => name.startsWith(`perro-${look}-`)));

export const characterOf = (pet: PetLooks): string | null => readyCharacter(looksOf(pet));

/** Lo que falta preguntar para saber su personaje; null si ya se sabe o si su especie aún no tiene. */
export function missingLook(pet: PetLooks): "color" | "look" | null {
  if (!isDog(pet.careGroup)) return null;
  if (!isPetColor(pet.color)) return "color";
  return lookOf(looksOf(pet)) ? null : "look";
}
