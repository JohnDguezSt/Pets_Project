import { type Family, familyOf } from "./family";

/** Colores que se pueden elegir. La base guarda este identificador; el nombre visible está en i18n. */
export type PetColor =
  | "negro"
  | "negroblanco"
  | "fuego"
  | "miel"
  | "chocolate"
  | "blanco"
  | "gris"
  | "manchado"
  | "atigrado"
  | "naranja"
  | "esmoquin"
  | "tricolor"
  | "naranjablanco"
  | "grisblanco"
  | "siames"
  | "cafe"
  | "amarillo"
  | "rojo"
  | "verde"
  | "azul"
  | "arena"
  | "violeta";

/** Los que se ofrecen a cada familia, en el orden en que se ven. */
const byFamily: Partial<Record<Family, readonly PetColor[]>> = {
  perro: ["negro", "negroblanco", "fuego", "miel", "chocolate", "blanco", "gris", "manchado"],
  gato: ["negro", "esmoquin", "atigrado", "naranja", "naranjablanco", "blanco", "gris", "grisblanco", "siames", "tricolor"],
  conejo: ["negro", "chocolate", "miel", "blanco", "gris", "manchado"],
  reptil: ["verde", "arena", "cafe", "amarillo", "naranja", "rojo", "gris", "negro", "blanco", "manchado", "azul"],
  pez: ["naranja", "naranjablanco", "rojo", "amarillo", "azul", "violeta", "blanco", "gris", "negro", "manchado", "cafe", "verde"],
  otro: ["miel", "cafe", "naranja", "blanco", "gris", "negro", "manchado"],
};
const others: readonly PetColor[] = ["negro", "cafe", "blanco", "gris", "manchado", "naranja", "amarillo", "rojo", "verde", "azul"];

/** `speciesSlug`: identificador de la especie en el catálogo (`taxa.slug`). */
export function colorsFor(speciesSlug: string): readonly PetColor[] {
  const family = familyOf(speciesSlug);
  return (family && byFamily[family]) ?? others;
}

const all: readonly string[] = [...new Set([...Object.values(byFamily).flat(), ...others])];

export const isPetColor = (value: unknown): value is PetColor => typeof value === "string" && all.includes(value);
