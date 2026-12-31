/** Familias que tienen personajes. El nombre va al inicio de cada imagen («gato-corto-negro»). */
export type Family = "perro" | "gato" | "conejo" | "ave" | "reptil" | "pez" | "otro";

/**
 * De la especie del catálogo (`taxa.slug`) a su familia y, si la especie ya lo
 * dice, a su tipo: una tortuga no necesita que se le pregunte a cuál se parece.
 * Las que no están (caballo, erizo, ajolote…) conservan la huella.
 */
const kin: Record<string, readonly [Family, look?: string]> = {
  perro: ["perro"],
  gato: ["gato"],
  conejo: ["conejo"],
  ave: ["ave"],
  perico_australiano: ["ave", "curvo"],
  ninfa: ["ave", "curvo"],
  canario: ["ave", "corto"],
  gallina: ["ave", "corral"],
  reptil: ["reptil"],
  tortuga: ["reptil", "tortuga"],
  serpiente: ["reptil", "serpiente"],
  iguana_verde: ["reptil", "lagarto"],
  gecko_leopardo: ["reptil", "lagarto"],
  pez: ["pez"],
  pez_dorado: ["pez", "redondo"],
  betta: ["pez", "aletas"],
  hamster: ["otro", "hamster"],
  jerbo: ["otro", "hamster"],
  raton: ["otro", "hamster"],
  rata: ["otro", "hamster"],
  cobaya: ["otro", "cuyo"],
  chinchilla: ["otro", "cuyo"],
  huron: ["otro", "huron"],
};

export const familyOf = (speciesSlug: string): Family | null => kin[speciesSlug]?.[0] ?? null;

/** El tipo que ya dice la especie, o null si depende de su raza o variedad. */
export const lookOfSpecies = (speciesSlug: string): string | null => kin[speciesSlug]?.[1] ?? null;
