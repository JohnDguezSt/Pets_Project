/** Cómo se pregunta la raza según la especie; `none` = no se pregunta. */
export type BreedKind = "breed" | "variety" | "either" | "none";

const kinds: Record<string, BreedKind> = {
  perro: "breed",
  gato: "breed",
  conejo: "breed",
  ave: "variety",
  reptil: "variety",
  pez: "variety",
  animal: "none",
};

/** `speciesSlug`: identificador de la especie en el catálogo (`taxa.slug`). */
export function breedKind(speciesSlug: string): BreedKind {
  return kinds[speciesSlug] ?? "either";
}
