import type { VaccinePet } from "@/domain/vaccines/suggest";
import { vaccineSchedule } from "@/domain/vaccines/schedule";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { HealthRecord } from "@/server/health";

/** Ayuda para registrar una vacuna: nombres para completar y lo necesario para sugerir la próxima fecha. */
export type VaccineAid = {
  names: readonly string[];
  /** «Suele ir cada año», por nombre. */
  hints: Readonly<Record<string, string>>;
  pet: VaccinePet & { name: string; female: boolean };
};

export function vaccineAid(
  animal: Pick<AnimalDetail, "name" | "sex" | "speciesSlug" | "birthDate" | "birthDatePrecision">,
  records: readonly HealthRecord[],
): VaccineAid {
  const t = getMessages().health;
  const rules = vaccineSchedule[animal.speciesSlug] ?? [];
  return {
    names: rules.length > 0 ? rules.flatMap((rule) => rule.names) : t.vaccineSuggestions,
    hints: Object.fromEntries(rules.flatMap((rule) => rule.names.map((name) => [name, t.suggest.usually(rule.every)]))),
    pet: {
      name: animal.name,
      female: animal.sex === "female",
      species: animal.speciesSlug,
      birthDate: animal.birthDate,
      birthPrecision: animal.birthDatePrecision,
      applied: records.flatMap(({ id, vaccine, occurredOn, status }) =>
        vaccine && status === "active" ? [{ id, name: vaccine.name, on: occurredOn }] : [],
      ),
    },
  };
}
