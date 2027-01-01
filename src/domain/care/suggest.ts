import { type DatePrecision, daysBetween } from "@/domain/animals/age";
import type { VaccinePart } from "@/domain/vaccines/schedule";
import { covers, findVaccineRule, fold, partsAs, shift } from "@/domain/vaccines/suggest";
import { type CareFacts, type CareItem, careCatalog, type DogSize, lifestyle, sizeOfBreed, type Trait } from "./catalog";
import { type CareCondition, conditionItems } from "./conditions";

export type CareAnswer = "ask" | "done" | "declined";

type Dose = { id: string; name: string; on: string; precision: DatePrecision; /** Qué incluye, si es combinada y se sabe. */ parts?: readonly VaccinePart[] | null };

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
  /** Ya tiene anotado un preventivo de gusano del corazón. */
  heartwormGiven: boolean;
  /** Sus antecedentes vigentes. */
  conditions: readonly CareCondition[];
};

/** Lo que la persona ha contado y respondido. */
export type CareState = {
  traits: readonly Trait[];
  size: DogSize | null;
  answers: Readonly<Record<string, { answer: CareAnswer; on: string }>>;
};

export type CareLists = {
  ask: { item: CareItem; why: string; saved: boolean; /** Quizá ya venía en esta combinada: no se ha dicho qué incluye. */ maybeIn?: Dose }[];
  /** Todavía no tiene la edad. */
  later: { item: CareItem; on: string }[];
  settled: { item: CareItem; how: "recorded" | "done" | "declined"; /** La última anotada. */ dose?: Dose; /** Venía dentro de esa combinada. */ within?: boolean }[];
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

/** ¿Hay una lista general para esta especie? */
export const hasCareCatalog = (species: string) => Object.hasOwn(careCatalog, species);

/** ¿Hay algo que preguntar por este animal: por su especie o por sus antecedentes? */
export const hasCare = (pet: CarePet) => hasCareCatalog(pet.species) || conditionItems(pet.species, pet.conditions).length > 0;

/** Falta preguntar el tamaño: es un perro y su raza no lo dice. */
export const asksSize = (pet: CarePet) => pet.species === "perro" && sizeOfBreed(fold(pet.breed ?? "")) === null;

/** Ya respondió cómo vive, o para su especie no se pregunta. */
export const knowsLifestyle = (species: string, traits: readonly Trait[]) =>
  !lifestyle[species] || traits.includes("none") || lifestyle[species].some(({ trait }) => traits.includes(trait));

/** Qué preguntar al veterinario, qué viene después y qué ya quedó. No diagnostica ni decide. */
export function suggestCare(pet: CarePet, state: CareState, today: string): CareLists {
  const breed = fold(pet.breed ?? "");
  const lastCombined = pet.applied.find(({ name }) => findVaccineRule(pet.species, name)?.parts);
  const facts: CareFacts = {
    days: ageInDays(pet, today),
    years: yearsOn(pet, today),
    breed,
    size: sizeOfBreed(breed) ?? state.size,
    female: pet.female,
    notSterilized: pet.notSterilized,
    heartwormGiven: pet.heartwormGiven,
    has: (trait) => state.traits.includes(trait),
    combined: lastCombined ? (lastCombined.parts?.length ? "known" : "unknown") : null,
  };
  const lists: CareLists = { ask: [], later: [], settled: [] };

  // Primero lo que piden sus antecedentes; lo general que ya cubren no se repite.
  const own = conditionItems(pet.species, pet.conditions);
  const covered = new Set(own.flatMap(({ replaces }) => replaces ?? []));
  const general = (careCatalog[pet.species] ?? []).filter(({ key }) => !covered.has(key));

  for (const item of [...own, ...general]) {
    if (item.kind === "vaccine") {
      const rule = findVaccineRule(pet.species, item.rule)!;
      const dose = pet.applied.find((applied) => covers(rule, applied) || item.also?.test(fold(applied.name)));
      if (dose) {
        lists.settled.push({ item, how: "recorded", dose, within: partsAs(dose.parts).includes(item.rule) });
        continue;
      }
    }
    if (item.kind !== "condition" && item.when && !item.when(facts)) continue;

    const given = state.answers[item.key];
    // Lo que se repite vuelve a preguntarse cuando toca otra vez.
    const again = item.kind === "vaccine" ? undefined : item.again;
    if (given && given.answer !== "ask" && (!again || today < shift(given.on, { months: again }))) {
      lists.settled.push({ item, how: given.answer });
    } else if (item.kind === "vaccine" && facts.days !== null && facts.days < item.fromDays) {
      lists.later.push({ item, on: shift(today, { days: item.fromDays - facts.days }) });
    } else {
      const canCome = item.kind === "vaccine" && lastCombined && partsAs(findVaccineRule(pet.species, lastCombined.name)?.parts).includes(item.rule);
      lists.ask.push({
        item,
        why: item.why(facts),
        saved: given?.answer === "ask",
        ...(canCome && facts.combined === "unknown" ? { maybeIn: lastCombined } : {}),
      });
    }
  }
  return lists;
}

/**
 * Lo que se lleva a la cita, como pregunta: lo que se marcó «Preguntar» o, con
 * `all` y sin nada marcado, la lista completa.
 */
export function careQuestions(pet: CarePet, state: CareState, today: string, all = false): { questions: string[]; vaccinesOnly: boolean } {
  const { ask } = suggestCare(pet, state, today);
  const marked = ask.filter(({ saved }) => saved);
  const carried = all && marked.length === 0 ? ask : marked;
  return {
    questions: carried.map(({ item }) => item.question),
    vaccinesOnly: carried.length > 0 && carried.every(({ item }) => item.kind === "vaccine"),
  };
}
