import { type DatePrecision, daysBetween } from "@/domain/animals/age";
import { type VaccineRule, vaccineSchedule } from "./schedule";

/** Lo que se necesita saber del animal para sugerir una fecha. */
export type VaccinePet = {
  /** `taxa.slug`. */
  species: string;
  birthDate: string | null;
  birthPrecision: DatePrecision | null;
  /** Sus vacunas vigentes. */
  applied: readonly { id: string; name: string; on: string }[];
};

export type VaccineAnswers = {
  name: string;
  /** Cuándo se la pusieron, con lo que se sepa: AAAA-MM-DD, AAAA-MM o AAAA. */
  applied: string;
  /** Respuesta a «¿Es la primera?». */
  first?: boolean;
  /** Años entre refuerzos que eligió. */
  every?: number;
};

/** Por qué se sugiere esa fecha. */
export type SuggestionReason = "atMonths" | "young" | "second" | "firstBooster" | "booster";

export type VaccineSuggestion =
  | { kind: "none" }
  /** No hay una frecuencia clara para esa vacuna o esa especie. */
  | { kind: "unknown" }
  | { kind: "needsDate"; rule: VaccineRule }
  | { kind: "needsMonth"; rule: VaccineRule }
  | { kind: "asksFirst"; rule: VaccineRule }
  /** Ya tiene una aplicación más reciente: esta es solo historia. */
  | { kind: "superseded"; rule: VaccineRule; by: string }
  | {
      /** `past`: el refuerzo ya tocaba; no se propone una fecha vencida. */
      kind: "date" | "past";
      rule: VaccineRule;
      date: string;
      reason: SuggestionReason;
      /** Años hasta esta fecha, si es un refuerzo que la persona puede espaciar. */
      every?: number;
      approximate: boolean;
    };

/** Con menos de esto entre dos dosis, el siguiente refuerzo todavía es el del año. */
const FIRST_YEAR_DAYS = 400;
const SERIES_DAYS = 300;

export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Suma días, meses o años a AAAA-MM-DD; si ese día no existe, el último del mes. */
export function shift(iso: string, { days = 0, months = 0, years = 0 }: { days?: number; months?: number; years?: number }): string {
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(year + years, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last) + days);
  return target.toISOString().slice(0, 10);
}

export function findVaccineRule(species: string, name: string): VaccineRule | null {
  const text = fold(name);
  return vaccineSchedule[species]?.find((rule) => rule.match.test(text)) ?? null;
}

/** Edad en días al aplicarla; null si no se sabe lo bastante. Con solo el año, basta para saber que ya no es una cría. */
function ageInDays({ birthDate, birthPrecision }: VaccinePet, on: string): number | null {
  if (!birthDate || !birthPrecision) return null;
  if (birthPrecision !== "year") return daysBetween(birthDate, on);
  const age = daysBetween(`${birthDate.slice(0, 4)}-12-31`, on);
  return age >= FIRST_YEAR_DAYS ? age : null;
}

/**
 * Próxima fecha que la app puede sugerir para una vacuna. No decide nada: la
 * persona la acepta o escribe la que indicó su veterinario. `ignore` es el
 * registro que se está corrigiendo.
 */
export function suggestNextVaccine(pet: VaccinePet, answers: VaccineAnswers, today: string, ignore?: string): VaccineSuggestion {
  const text = fold(answers.name);
  if (text.length < 3) return { kind: "none" };
  const rule = findVaccineRule(pet.species, text);
  if (!rule) {
    // «Tri»: todavía se está escribiendo una que sí está en la lista.
    const typing = vaccineSchedule[pet.species]?.some(({ names }) => names.some((name) => fold(name).startsWith(text)));
    return { kind: typing ? "none" : "unknown" };
  }
  if (/^\d{4}$/.test(answers.applied)) return { kind: "needsMonth", rule };
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(answers.applied)) return { kind: "needsDate", rule };

  const approximate = answers.applied.length === 7;
  const on = approximate ? `${answers.applied}-01` : answers.applied;
  const others = pet.applied.filter((dose) => dose.id !== ignore && rule.match.test(fold(dose.name))).map((dose) => dose.on);
  const newer = others.filter((dose) => dose > on).sort().at(-1);
  if (newer) return { kind: "superseded", rule, by: newer };
  const previous = others.filter((dose) => dose < on).sort().at(-1);

  const age = ageInDays(pet, on);
  const answer = (date: string, reason: SuggestionReason, every?: number): VaccineSuggestion => ({
    kind: date < today ? "past" : "date",
    rule,
    date,
    reason,
    every,
    approximate,
  });

  if (rule.againAtMonths && age !== null && pet.birthDate) {
    const again = shift(pet.birthDate, { months: rule.againAtMonths });
    if (on < again) return answer(again, "atMonths");
  }
  if (rule.secondDoseDays) {
    if (rule.youngUntilWeeks && age !== null && age < rule.youngUntilWeeks * 7) return answer(shift(on, { days: rule.secondDoseDays }), "young");
    if (!previous) {
      if (answers.first === undefined) return { kind: "asksFirst", rule };
      if (answers.first) return answer(shift(on, { days: rule.secondDoseDays }), "second");
    }
  }

  const chosen = rule.options?.find((years) => years === answers.every);
  const early = (age !== null && age < FIRST_YEAR_DAYS) || (previous !== undefined && daysBetween(previous, on) < SERIES_DAYS);
  if (!chosen && early && rule.every > 1) return answer(shift(on, { years: 1 }), "firstBooster", 1);
  const every = chosen ?? rule.every;
  return answer(shift(on, { years: every }), "booster", every);
}
