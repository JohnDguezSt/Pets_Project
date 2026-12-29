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
  | "azul";

/** Los que se ofrecen según la especie (`taxa.slug`), en el orden en que se ven. */
const bySpecies: Record<string, readonly PetColor[]> = {
  perro: ["negro", "negroblanco", "fuego", "miel", "chocolate", "blanco", "gris", "manchado"],
  gato: ["negro", "esmoquin", "atigrado", "naranja", "naranjablanco", "blanco", "gris", "grisblanco", "siames", "tricolor"],
  conejo: ["negro", "chocolate", "miel", "blanco", "gris", "manchado"],
};
const others: readonly PetColor[] = ["negro", "cafe", "blanco", "gris", "manchado", "naranja", "amarillo", "rojo", "verde", "azul"];

export const colorsFor = (speciesSlug: string): readonly PetColor[] => bySpecies[speciesSlug] ?? others;

const all: readonly string[] = [...new Set([...Object.values(bySpecies).flat(), ...others])];

export const isPetColor = (value: unknown): value is PetColor => typeof value === "string" && all.includes(value);
