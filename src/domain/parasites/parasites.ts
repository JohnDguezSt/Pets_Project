/**
 * Desparasitar: contra qué, cada cuánto suele repetirse y qué cuidar. ÚNICO lugar
 * donde se cambian las frecuencias. Son guías generales, consultadas el 31 dic
 * 2026: la persona acepta o cambia la fecha, y la de su veterinario manda. La app
 * nunca calcula una dosis.
 *
 * [PENDIENTE] Que las revise un veterinario. Las guías no coinciden en perros y
 * gatos adultos que salen: ESCCAP y CAPC piden cada 3 meses; TroCCAP, para zonas
 * tropicales, cada mes.
 *
 * Conejos, aves, roedores, reptiles, peces y granja se registran sin fecha
 * sugerida: en conejos y aves de casa las fuentes no piden hacerlo por costumbre, y
 * de los demás falta consultar.
 */
import { shift } from "@/domain/vaccines/suggest";

/** Las claves se guardan: no se renombran. */
export const parasiteTargets = ["worms", "fleas_ticks", "heartworm"] as const;
export type ParasiteTarget = (typeof parasiteTargets)[number];
export const parasiteForms = ["tablet", "pipette", "collar", "syrup", "injection"] as const;
export type ParasiteForm = (typeof parasiteForms)[number];
/** Cuánto protege de pulgas y garrapatas, según la caja. */
export const parasiteLasts = { m1: { months: 1 }, w12: { days: 84 }, m8: { months: 8 } } as const;
export type ParasiteLasts = keyof typeof parasiteLasts;

export const isParasiteForm = (value: unknown): value is ParasiteForm => (parasiteForms as readonly unknown[]).includes(value);
export const isParasiteLasts = (value: unknown): value is ParasiteLasts => typeof value === "string" && Object.hasOwn(parasiteLasts, value);

type Source = { name: string; url: string };
const ESCCAP = { name: "ESCCAP 2026", url: "https://www.esccap.org/uploads/docs/buzlbaie_0461_ESCCAP_MG1__English_2026_update_v8.pdf" };
const ESCCAP_FLEAS = { name: "ESCCAP", url: "https://www.esccap.org/uploads/docs/cgqtqpf1_0720_ESCCAP_GL3__English_v19_1p.pdf" };
export const CAPC = { name: "CAPC", url: "https://capcvet.org/guidelines/general-guidelines/" };
const FERRETS = { name: "Universidad de Illinois", url: "https://vetmed.illinois.edu/2020/06/09/preventive-health-care-in-the-stinky-weasel/" };
const HORSES = { name: "AAEP", url: "https://aaep.org/resource/internal-parasite-control-guidelines/" };
const RABBITS = { name: "House Rabbit Society", url: "https://houserabbit.org/parasites" };
const BIRDS = { name: "RSPCA", url: "https://kb.rspca.org.au/knowledge-base/how-when-and-why-should-i-worm-my-birds/" };
const SAFETY = { name: "ANSES", url: "https://www.anses.fr/en/content/use-right-antiparasitic-product-your-pet" };

const HEARTWORM_SPECIES = ["perro", "gato", "huron"];
const WATER_SPECIES = ["pez", "pez_dorado", "betta", "anfibio", "ajolote"];
const BIRD_SPECIES = ["ave", "perico_australiano", "ninfa", "canario"];

/** De qué se le puede proteger, según su especie (`taxa.slug`). */
export const targetsOf = (species: string): readonly ParasiteTarget[] =>
  HEARTWORM_SPECIES.includes(species) ? parasiteTargets : WATER_SPECIES.includes(species) ? ["worms"] : ["worms", "fleas_ticks"];

/** ¿La duración del producto dice cuándo le toca otra vez? En las demás especies lo define su veterinario. */
export const usesLasts = (species: string) => HEARTWORM_SPECIES.includes(species);

export type ParasiteFacts = {
  species: string;
  /** Edad en días el día que se le dio; null si no se sabe. */
  ageDays: number | null;
  /** Es un gato que no sale ni convive con gatos que salen. */
  indoors: boolean;
};

export type ParasiteReason = "baby" | "young" | "adult" | "indoors" | "horse" | "foal" | "exam" | "lasts" | "unknownLasts" | "vet" | "monthly";
export type ParasiteSuggestion = { date: string | null; reason: ParasiteReason; source?: Source };

const BABY_DAYS = 56;
const YOUNG_MONTHS_DAYS = 182;

/** Cuándo suele tocarle otra vez, contado desde el día en que se le dio. */
export function suggestParasite({ species, ageDays, indoors }: ParasiteFacts, target: ParasiteTarget, on: string, lasts: ParasiteLasts | null): ParasiteSuggestion {
  if (target === "heartworm") return { date: shift(on, { months: 1 }), reason: "monthly", source: species === "huron" ? FERRETS : CAPC };
  if (target === "fleas_ticks") {
    if (!usesLasts(species)) return { date: null, reason: "vet" };
    return lasts ? { date: shift(on, parasiteLasts[lasts]), reason: "lasts", source: ESCCAP_FLEAS } : { date: null, reason: "unknownLasts" };
  }
  if (species === "perro" || species === "gato") {
    if (ageDays !== null && ageDays < BABY_DAYS) return { date: shift(on, { days: 14 }), reason: "baby", source: ESCCAP };
    if (ageDays !== null && ageDays < YOUNG_MONTHS_DAYS) return { date: shift(on, { months: 1 }), reason: "young", source: CAPC };
    return indoors ? { date: shift(on, { months: 6 }), reason: "indoors", source: ESCCAP } : { date: shift(on, { months: 3 }), reason: "adult", source: ESCCAP };
  }
  if (species === "caballo")
    return ageDays !== null && ageDays < 365 ? { date: null, reason: "foal" } : { date: shift(on, { months: 6 }), reason: "horse", source: HORSES };
  if (species === "conejo") return { date: null, reason: "exam", source: RABBITS };
  if (BIRD_SPECIES.includes(species)) return { date: null, reason: "exam", source: BIRDS };
  return { date: null, reason: "vet" };
}

export type ParasiteWarning = { key: "permethrin" | "fipronil" | "age" | "species"; source?: Source };

/** Lo que hay que cuidar antes de ponerle algo contra pulgas y garrapatas. */
export function parasiteWarnings({ species, ageDays }: Pick<ParasiteFacts, "species" | "ageDays">, targets: readonly ParasiteTarget[]): ParasiteWarning[] {
  if (!targets.includes("fleas_ticks")) return [];
  const list: ParasiteWarning[] = [];
  if (species === "gato") list.push({ key: "permethrin", source: SAFETY });
  else if (species === "conejo") list.push({ key: "fipronil", source: SAFETY });
  else if (species !== "perro") list.push({ key: "species", source: SAFETY });
  if (ageDays !== null && ageDays < YOUNG_MONTHS_DAYS) list.push({ key: "age" });
  return list;
}

/** Lo registrado de una mascota, de lo más reciente a lo más antiguo. */
export type ParasiteDose = {
  id: string;
  on: string;
  targets: readonly { target: ParasiteTarget; nextDueOn: string | null; nextDueSuggested: boolean }[];
};

/** Uno más reciente que también protege de eso: la fecha del anterior ya no cuenta. */
export const newerDose = (doses: readonly ParasiteDose[], target: ParasiteTarget, on: string, ignore?: string): string | null =>
  doses.filter((dose) => dose.id !== ignore && dose.on > on && dose.targets.some((item) => item.target === target)).map((dose) => dose.on).sort().at(-1) ?? null;

/** Con qué se identifica el aviso de cada cosa: un registro puede tener varios. */
export const parasiteStateKey = (recordId: string, target: string) => `${recordId}:${target}`;
