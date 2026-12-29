import type { CareSource } from "@/domain/care/catalog";

/**
 * Lo que le hace daño a cada especie. Consultado el 29 dic 2026; falta que lo
 * revise un veterinario. No es una lista completa, y así se dice en pantalla.
 *
 * - Perros y gatos: Merck Veterinary Manual, «Food Hazards», y ASPCA Animal
 *   Poison Control, «People Foods to Avoid». El aguacate no va: ahí no figura
 *   como tóxico para ellos. Las uvas en gatos, con un solo caso, van en «evitar».
 * - Huesos: los cocidos se astillan (AKC) y las botanas de hueso horneadas o
 *   ahumadas tienen aviso de la FDA (2017). Crudos: pueden atorarse o romper un
 *   diente; nadie ha medido si son más seguros que los cocidos (Animals 2025).
 *   Patas de pollo deshidratadas: no se encontró un estudio; van en «con cuidado».
 * - Conejos, cuyos y hámsters: Ontario SPCA, Woodgreen y Merck.
 * - Aves: Universidad de Illinois y Merck. Caballos y granja: Merck y ASPCA.
 * - Reptiles, anfibios y peces: sin lista, por falta de una fuente clara.
 */
export const HARMFUL = ["chocolate", "grapes", "onion", "xylitol", "macadamia", "alcohol", "dough", "avocado", "potato", "cookedBones", "rawBones", "driedFeet", "milk", "citrus", "nuts", "salt"] as const;
export type Harmful = (typeof HARMFUL)[number];
export type HarmfulList = { never: readonly Harmful[]; avoid: readonly Harmful[]; care: readonly Harmful[]; sources: readonly CareSource[] };

const MERCK = { name: "Manual Veterinario Merck", url: "https://www.merckvetmanual.com/special-pet-topics/poisoning/food-hazards" };
const ASPCA = { name: "ASPCA", url: "https://www.aspca.org/pet-care/aspca-poison-control/people-foods-avoid-feeding-your-pets" };
const ONTARIO = { name: "Ontario SPCA", url: "https://ontariospca.ca/?p=153214" };
const WOODGREEN = { name: "Woodgreen", url: "https://woodgreen.org.uk/pet-advice/guinea-pig/poisonous-food-and-plants-for-guinea-pigs/" };
const ILLINOIS = { name: "Universidad de Illinois", url: "https://vetmed.illinois.edu/pet-health-columns/bad-for-birds-prevent-poisoning-in-avian-pets/" };

const AKC_BONES = { name: "American Kennel Club", url: "https://www.akc.org/expert-advice/nutrition/can-dogs-eat-bones/" };
const RAW_REVIEW = { name: "Animals 2025", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11816250/" };

/** Crudo: bacterias y falta de beneficios probados. */
export const RAW_SOURCE: CareSource = {
  name: "WSAVA",
  url: "https://wsava.org/wp-content/uploads/2020/05/WSAVA-Global-Nutrition-Committee-Statement-on-Risks-of-Raw-Meat.pdf",
};
/**
 * Crudo con croquetas: el 29 dic 2026 no se encontró un estudio que mida qué
 * pasa al juntarlos. Lo que sí está documentado es el cambio de golpe.
 */
export const SWITCH_SOURCE: CareSource = { name: "American Kennel Club", url: "https://www.akc.org/expert-advice/nutrition/right-way-switch-dog-foods/" };

const lists: Record<string, HarmfulList> = {
  perros: { never: ["chocolate", "grapes", "onion", "xylitol", "macadamia", "alcohol", "dough", "cookedBones"], avoid: ["milk", "salt"], care: ["rawBones", "driedFeet"], sources: [MERCK, ASPCA, AKC_BONES, RAW_REVIEW] },
  gatos: { never: ["onion", "chocolate", "alcohol", "dough", "cookedBones"], avoid: ["grapes", "milk", "salt"], care: ["rawBones"], sources: [MERCK, ASPCA, RAW_REVIEW] },
  pequenos_mamiferos: { never: ["avocado", "chocolate", "onion", "potato"], avoid: ["citrus", "nuts", "milk"], care: [], sources: [ONTARIO, WOODGREEN] },
  aves: { never: ["avocado", "chocolate", "onion"], avoid: ["salt"], care: [], sources: [ILLINOIS, ASPCA] },
  equinos: { never: ["avocado", "chocolate"], avoid: [], care: [], sources: [MERCK, ASPCA] },
  granja: { never: ["avocado", "chocolate"], avoid: [], care: [], sources: [MERCK, ASPCA] },
};

export const harmfulFor = (careGroup: string): HarmfulList | null => lists[careGroup] ?? null;

/** Cómo lo escribe la gente; solo lo que no se confunde con otra cosa. */
const words: Partial<Record<Harmful, string>> = {
  chocolate: "chocolates?|cocoa|cacao|caf[ée]",
  grapes: "uvas?|pasas|pasitas",
  onion: "cebollas?|ceboll[íi]n|cebollines|ajos?|poros?",
  xylitol: "xilitol",
  macadamia: "macadamias?",
  alcohol: "cerveza|vino|alcohol",
  avocado: "aguacates?|guacamole",
};

/** Lo que nunca debe comer y sí está en lo que escribió; «sin cebolla» no cuenta. */
export const harmfulIn = (text: string, careGroup: string): Harmful[] =>
  (harmfulFor(careGroup)?.never ?? []).filter(
    (item) => words[item] && new RegExp(`(?<!\\bsin (?:\\p{L}+ (?:ni|y) )?)(?<!\\p{L})(?:${words[item]})(?!\\p{L})`, "iu").test(text),
  );
