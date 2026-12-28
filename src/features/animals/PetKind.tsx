import { getMessages } from "@/i18n";
import type { AnimalListItem } from "@/server/animals";

/**
 * Qué animal es, en la lista de Mis mascotas: su raza o, si no la tiene
 * guardada, la especie. Con la raza, el lector de pantalla oye también la especie.
 */
export function PetKind({ animal }: { animal: AnimalListItem }) {
  const species = animal.speciesUncertain
    ? `${animal.speciesName}, ${getMessages().myPets.uncertainSpecies}`
    : animal.speciesName;
  return (
    <>
      {animal.breed ? <span className="visuallyHidden">{species}: </span> : null}
      <span title={animal.breed ?? undefined}>{animal.breed ?? species}</span>
    </>
  );
}
