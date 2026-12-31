import type { CareState } from "@/domain/care/suggest";
import type { ParasiteDose } from "@/domain/parasites/parasites";
import type { Suggestion } from "@/design-system/primitives";
import type { VaccinePet } from "@/domain/vaccines/suggest";
import { vaccineSchedule } from "@/domain/vaccines/schedule";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { HealthRecord } from "@/server/health";

/** Ayuda para registrar una vacuna o una desparasitación: nombres para completar y lo necesario para sugerir la próxima fecha. */
export type VaccineAid = {
  /** Con «Suele ir cada año» debajo. */
  names: readonly Suggestion[];
  pet: VaccinePet & { name: string; female: boolean };
  /** Para sugerir cuándo le toca desparasitarse. */
  parasites: { indoors: boolean; doses: readonly ParasiteDose[] };
};

/** Un gato que, según su tutora, no sale ni convive con gatos que salen. */
export const livesIndoors = (species: string, care: CareState | null) => species === "gato" && (care?.traits.includes("none") ?? false);

/** Lo vigente que se le ha dado contra parásitos, lo más reciente arriba. */
export const parasiteDoses = (records: readonly HealthRecord[]): ParasiteDose[] =>
  records.flatMap(({ id, parasite, occurredOn, status }) => (parasite && status === "active" ? [{ id, on: occurredOn, targets: parasite.targets }] : []));

export function vaccineAid(
  animal: Pick<AnimalDetail, "name" | "sex" | "speciesSlug" | "birthDate" | "birthDatePrecision">,
  records: readonly HealthRecord[],
  care: CareState | null = null,
): VaccineAid {
  const t = getMessages().health;
  const rules = vaccineSchedule[animal.speciesSlug] ?? [];
  return {
    names:
      rules.length > 0
        ? rules.flatMap((rule) => rule.names.map((value) => ({ value, detail: t.suggest.usually(rule.every), icon: "syringe" as const })))
        : t.vaccineSuggestions,
    parasites: { indoors: livesIndoors(animal.speciesSlug, care), doses: parasiteDoses(records) },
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
