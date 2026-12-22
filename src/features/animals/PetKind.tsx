import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import type { AnimalListItem } from "@/server/animals";
import { speciesIcon } from "./species-icon";

/**
 * Qué animal es, en las tarjetas de Mis mascotas: su raza o, si no la tiene
 * guardada, la especie. Con la raza, la especie la dice el icono; el lector de
 * pantalla la oye escrita.
 */
export function PetKind({ animal }: { animal: AnimalListItem }) {
  const species = animal.speciesUncertain
    ? `${animal.speciesName}, ${getMessages().myPets.uncertainSpecies}`
    : animal.speciesName;
  return (
    <>
      <Icon name={speciesIcon(animal.careGroup)} />
      {animal.breed ? <span className="visuallyHidden">{species}: </span> : null}
      <span title={animal.breed ?? undefined}>{animal.breed ?? species}</span>
    </>
  );
}
