import { characterName, isLook, type Look, LOOKS, lookOf, standInName, type Looks } from "@/domain/animals/character";
import { isPetColor, type PetColor } from "@/domain/animals/color";
import { familyOf } from "@/domain/animals/family";
import { getMessages } from "@/i18n";
import { characterImages } from "./images";

/** De una mascota guardada, lo que decide su personaje. */
export type PetLooks = { speciesSlug: string; breed: string | null; color: string | null; looksLike: string | null };

const looksOf = ({ speciesSlug, breed, color, looksLike }: PetLooks): Looks => ({
  species: speciesSlug,
  breed,
  looksLike,
  color: isPetColor(color) ? color : null,
});

/** Cómo se llama ese tipo en su familia («Orejas caídas»); null si no es de los suyos. */
export function lookName(speciesSlug: string, look: string | null): string | null {
  const family = familyOf(speciesSlug);
  const names: Partial<Record<Look, string>> = family ? getMessages().looks.types[family] : {};
  return (isLook(speciesSlug, look) && names[look]) || null;
}

/** Nombre de la imagen, o null si faltan datos o si todavía no existe ni hay otra que la supla. */
export function readyCharacter(looks: Looks): string | null {
  return [characterName(looks), standInName(looks)].find((name) => name && name in characterImages) ?? null;
}

/** Los tipos de su familia que ya tienen imagen, en su color si ya lo dijo: los demás no se ofrecen. */
export function offeredLooks(speciesSlug: string, color?: PetColor | null): { look: Look; sample: string }[] {
  const family = familyOf(speciesSlug);
  if (!family) return [];
  return LOOKS[family].flatMap((look) => {
    const own = Object.keys(characterImages).filter((name) => name.startsWith(`${family}-${look}-`));
    const sample = readyCharacter({ species: speciesSlug, breed: null, looksLike: look, color }) ?? own.find((name) => name.endsWith("-miel")) ?? own[0];
    return sample ? [{ look, sample }] : [];
  });
}

export const characterOf = (pet: PetLooks): string | null => readyCharacter(looksOf(pet));

/** Lo que falta preguntar para saber su personaje; null si ya se sabe o si su especie no tiene. */
export function missingLook(pet: PetLooks): "color" | "look" | null {
  if (!familyOf(pet.speciesSlug)) return null;
  if (!isPetColor(pet.color)) return "color";
  return lookOf(looksOf(pet)) ? null : "look";
}
