import type { CarePet } from "@/domain/care/suggest";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";
import type { HealthRecord } from "@/server/health";

/** Lo que las sugerencias necesitan de la mascota y su expediente. */
export const carePet = (
  animal: Pick<AnimalDetail, "speciesSlug" | "breed" | "sex" | "sterilized" | "birthDate" | "birthDatePrecision">,
  records: readonly HealthRecord[],
  conditions: readonly Condition[],
): CarePet => ({
  species: animal.speciesSlug,
  breed: animal.breed,
  female: animal.sex === "female",
  notSterilized: animal.sterilized === "no",
  birthDate: animal.birthDate,
  birthPrecision: animal.birthDatePrecision,
  applied: records.flatMap(({ id, vaccine, status, occurredOn: on, precision }) =>
    vaccine && status === "active" ? [{ id, name: vaccine.name, on, precision, parts: vaccine.parts }] : [],
  ),
  heartwormGiven: records.some(({ parasite, status }) => status === "active" && parasite?.targets.some(({ target }) => target === "heartworm")),
  conditions,
});
