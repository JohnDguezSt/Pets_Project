import type { Suggestion } from "@/design-system/primitives";
import type { VaccinePet } from "@/domain/vaccines/suggest";
import { vaccineSchedule } from "@/domain/vaccines/schedule";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { HealthRecord } from "@/server/health";

/** Ayuda para registrar una vacuna: nombres para completar y lo necesario para sugerir la próxima fecha. */
export type VaccineAid = {
  /** Con «Suele ir cada año» debajo. */
  names: readonly Suggestion[];
  pet: VaccinePet & { name: string; female: boolean };
};

export function vaccineAid(
  animal: Pick<AnimalDetail, "name" | "sex" | "speciesSlug" | "birthDate" | "birthDatePrecision">,
  records: readonly HealthRecord[],
): VaccineAid {
  const t = getMessages().health;
  const rules = vaccineSchedule[animal.speciesSlug] ?? [];
  return {
    names:
      rules.length > 0
        ? rules.flatMap((rule) => rule.names.map((value) => ({ value, detail: t.suggest.usually(rule.every), icon: "syringe" as const })))
        : t.vaccineSuggestions,
    pet: {
      name: animal.name,
      female: animal.sex === "female",
      species: animal.speciesSlug,
      birthDate: animal.birthDate,
      birthPrecision: animal.birthDatePrecision,
      applied: records.flatMap(({ id, vaccine, occurredOn, status }) =>
        vaccine && status === "active" ? [{ id, name: vaccine.name, on: occurredOn, parts: vaccine.parts }] : [],
      ),
    },
  };
}
