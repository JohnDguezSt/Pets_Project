import type { CivilDate } from "@/domain/animals/age";
import { formatMicrochip } from "@/domain/animals/microchip";
import { hasMonthlyCelebrations, monthsReached } from "@/domain/celebrations/celebrations";
import { factsOf } from "@/features/celebrations/model";
import type { AnimalDetail, SpeciesCatalog } from "@/server/animals";
import type { EmergencyContact } from "@/server/contacts";
import { type AnimalFormValues, OTHER_SPECIES } from "./form-state";

/** Valores iniciales del formulario a partir de un animal guardado (edición). */
export function formValuesFrom(
  animal: AnimalDetail,
  contacts: readonly EmergencyContact[],
  catalog: SpeciesCatalog,
  today: CivilDate,
): AnimalFormValues {
  const quick = catalog.quickPicks.some((taxon) => taxon.id === animal.taxonId);
  const [year, month] = animal.birthDate?.split("-") ?? [];
  // La casilla de cada mes solo se pregunta si todavía puede servir: especie que los festeja y sin cumplir un año.
  const months = monthsReached(factsOf(animal), today);
  const asksMonths =
    hasMonthlyCelebrations(animal.careGroup) && (months === null ? !animal.birthDatePrecision : months < 12);
  return {
    name: animal.name,
    taxonChoice: quick ? animal.taxonId : OTHER_SPECIES,
    taxonListed: quick ? undefined : animal.taxonId,
    uncertain: animal.speciesUncertain,
    sex: animal.sex ?? undefined,
    sterilized: animal.sterilized ?? undefined,
    birthPrecision: animal.birthDatePrecision ?? "unknown",
    birthDay: animal.birthDatePrecision === "day" ? (animal.birthDate ?? undefined) : undefined,
    birthMonth: animal.birthDatePrecision === "month" && month ? String(Number(month)) : undefined,
    birthYear: animal.birthDatePrecision === "year" || animal.birthDatePrecision === "month" ? year : undefined,
    arrivedOn: animal.arrivedOn ?? undefined,
    celebrateMonths: asksMonths ? animal.celebrateMonths : undefined,
    breed: animal.breed ?? undefined,
    color: animal.color ?? undefined,
    looksLike: animal.looksLike ?? undefined,
    marks: animal.marks ?? undefined,
    microchip: animal.microchip ? formatMicrochip(animal.microchip) : undefined,
    handling: animal.handling ?? undefined,
    contacts: contacts.map(({ name, relation, phone }) => ({ name, relation: relation ?? undefined, phone })),
  };
}
