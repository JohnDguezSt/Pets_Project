import { type DatePrecision, daysBetween } from "@/domain/animals/age";
import { findVaccineRule, fold, shift } from "@/domain/vaccines/suggest";
import { type CareFacts, type CareItem, careCatalog, type DogSize, lifestyle, sizeOfBreed, type Trait } from "./catalog";

export type CareAnswer = "ask" | "done" | "declined";

type Dose = { name: string; on: string; precision: DatePrecision };

export type CarePet = {
  /** `taxa.slug`. */
  species: string;
  breed: string | null;
  female: boolean;
  notSterilized: boolean;
  birthDate: string | null;
  birthPrecision: DatePrecision | null;
  /** Vacunas vigentes, de la más reciente a la más antigua. */
  applied: readonly Dose[];
};

/** Lo que la persona ha contado y respondido. */
export type CareState = {
  traits: readonly Trait[];
  size: DogSize | null;
  answers: Readonly<Record<string, { answer: CareAnswer; on: string }>>;
};

export type CareLists = {
  ask: { item: CareItem; why: string; saved: boolean }[];
  /** Todavía no tiene la edad. */
  later: { item: CareItem; on: string }[];
  settled: { item: CareItem; how: "recorded" | "done" | "declined"; /** La última anotada. */ dose?: Dose }[];
};

/**
 * Edad en días. Con solo el año se toma el nacimiento más tardío posible, para no
 * adelantar nada; si ni así cumple uno, no se sabe lo bastante.
 */
function ageInDays({ birthDate, birthPrecision }: CarePet, today: string): number | null {
  if (!birthDate || !birthPrecision) return null;
  if (birthPrecision !== "year") return Math.max(0, daysBetween(birthDate, today));
  const age = daysBetween(`${birthDate.slice(0, 4)}-12-31`, today);
  return age >= 365 ? age : null;
}

/** Años cumplidos: con un aniversario de verdad, no dividiendo días. */
function yearsOn({ birthDate, birthPrecision }: CarePet, today: string): number | null {
  if (!birthDate || !birthPrecision) return null;
  const birth = birthPrecision === "year" ? `${birthDate.slice(0, 4)}-12-31` : birthDate;
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4)) - (today.slice(5) < birth.slice(5) ? 1 : 0);
  return birthPrecision === "year" && years < 1 ? null : Math.max(0, years);
}

/** ¿Hay algo que sugerir para esta especie? */
export const hasCareCatalog = (species: string) => Object.hasOwn(careCatalog, species);

/** Falta preguntar el tamaño: es un perro y su raza no lo dice. */
export const asksSize = (pet: CarePet) => pet.species === "perro" && sizeOfBreed(fold(pet.breed ?? "")) === null;

/** Ya respondió cómo vive, o para su especie no se pregunta. */
export const knowsLifestyle = (species: string, traits: readonly Trait[]) =>
  !lifestyle[species] || traits.includes("none") || lifestyle[species].some(({ trait }) => traits.includes(trait));

/** Qué preguntar al veterinario, qué viene después y qué ya quedó. No diagnostica ni decide. */
export function suggestCare(pet: CarePet, state: CareState, today: string): CareLists {
  const breed = fold(pet.breed ?? "");
  const facts: CareFacts = {
    days: ageInDays(pet, today),
    years: yearsOn(pet, today),
    breed,
    size: sizeOfBreed(breed) ?? state.size,
    female: pet.female,
    notSterilized: pet.notSterilized,
    has: (trait) => state.traits.includes(trait),
  };
  const lists: CareLists = { ask: [], later: [], settled: [] };

  for (const item of careCatalog[pet.species] ?? []) {
    if (item.kind === "vaccine") {
      const dose = pet.applied.find(
        ({ name }) => findVaccineRule(pet.species, name)?.names.includes(item.rule) || item.also?.test(fold(name)),
      );
      if (dose) {
        lists.settled.push({ item, how: "recorded", dose });
        continue;
      }
    }
    if (item.when && !item.when(facts)) continue;

    const given = state.answers[item.key];
    // Lo que se repite vuelve a preguntarse cuando toca otra vez.
    const again = item.kind === "check" ? item.again : undefined;
    if (given && given.answer !== "ask" && (!again || today < shift(given.on, { months: again }))) {
      lists.settled.push({ item, how: given.answer });
    } else if (item.kind === "vaccine" && facts.days !== null && facts.days < item.fromDays) {
      lists.later.push({ item, on: shift(today, { days: item.fromDays - facts.days }) });
    } else {
      lists.ask.push({ item, why: item.why(facts), saved: given?.answer === "ask" });
    }
  }
  return lists;
}
