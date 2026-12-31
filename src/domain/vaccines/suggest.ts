import { type DatePrecision, daysBetween } from "@/domain/animals/age";
import { type VaccinePart, vaccineParts, type VaccineRule, vaccineSchedule } from "./schedule";

/** Lo que se necesita saber del animal para sugerir una fecha. */
export type VaccinePet = {
  /** `taxa.slug`. */
  species: string;
  birthDate: string | null;
  birthPrecision: DatePrecision | null;
  /** Sus vacunas vigentes. */
  applied: readonly { id: string; name: string; on: string; parts?: readonly VaccinePart[] | null }[];
};

export type VaccineAnswers = {
  name: string;
  /** Cuándo se la pusieron, con lo que se sepa: AAAA-MM-DD, AAAA-MM o AAAA. */
  applied: string;
  /** Qué incluye, si es combinada y se sabe. */
  parts?: readonly VaccinePart[];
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

/** ¿Esa dosis cuenta para esta vacuna? También si venía dentro de una combinada. */
export const covers = (rule: VaccineRule, dose: { name: string; parts?: readonly VaccinePart[] | null }) =>
  rule.match.test(fold(dose.name)) || partsAs(dose.parts).some((name) => rule.names.includes(name));

/** Las vacunas sueltas a las que equivale lo que incluye. */
export const partsAs = (parts: readonly VaccinePart[] | null | undefined): string[] =>
  (parts ?? []).flatMap((part) => {
    const { as } = vaccineParts[part] as { as?: string };
    return as ? [as] : [];
  });

/** «Moquillo, parvovirus y leptospirosis». */
export const listParts = (parts: readonly VaccinePart[]): string => {
  const text = new Intl.ListFormat("es-MX", { type: "conjunction" }).format(parts.map((part) => vaccineParts[part].label.toLocaleLowerCase("es-MX")));
  return text.charAt(0).toLocaleUpperCase("es-MX") + text.slice(1);
};

/** La frecuencia de una combinada depende de lo que incluye: manda lo que va cada año. */
function withParts(rule: VaccineRule, parts: readonly VaccinePart[] = []): VaccineRule {
  if (!rule.parts || parts.length === 0) return rule;
  const yearly = parts.filter((part) => "yearly" in vaccineParts[part]);
  return yearly.length > 0
    ? { ...rule, every: 1, options: undefined, note: `Va cada año por lo que incluye: ${listParts(yearly).toLocaleLowerCase("es-MX")}.` }
    : { ...rule, every: 3, options: [1, 3], note: "En Latinoamérica la etiqueta suele pedirla más seguido." };
}

/** Edad en días al aplicarla; null si no se sabe lo bastante. Con solo el año, basta para saber que ya no es una cría. */
export function ageInDays({ birthDate, birthPrecision }: Pick<VaccinePet, "birthDate" | "birthPrecision">, on: string): number | null {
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
  const found = findVaccineRule(pet.species, text);
  if (!found) {
    // «Tri»: todavía se está escribiendo una que sí está en la lista.
    const typing = vaccineSchedule[pet.species]?.some(({ names }) => names.some((name) => fold(name).startsWith(text)));
    return { kind: typing ? "none" : "unknown" };
  }
  const rule = withParts(found, answers.parts);
  if (/^\d{4}$/.test(answers.applied)) return { kind: "needsMonth", rule };
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(answers.applied)) return { kind: "needsDate", rule };

  const approximate = answers.applied.length === 7;
  const on = approximate ? `${answers.applied}-01` : answers.applied;
  const others = pet.applied.filter((dose) => dose.id !== ignore && covers(found, dose)).map((dose) => dose.on);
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
