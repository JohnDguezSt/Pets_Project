import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import type { AnimalListItem } from "@/server/animals";
import { PetPhoto } from "./PetPhoto";
import { speciesIcon, speciesLabel } from "./species-icon";
import styles from "./PetCard.module.css";

type PetCardProps = {
  animal: AnimalListItem;
  /** Edad ya formateada, o null si no hay fecha de nacimiento (no se muestra nada). */
  age: string | null;
  /** Atributo `sizes` de la foto, según el lugar de la tarjeta. */
  photoSizes: string;
};

/**
 * Tarjeta de mascota: foto a toda la tarjeta, especie en un chip blanco y
 * un panel difuminado con el nombre (cortado a 2 líneas) y la flecha.
 * Toda la tarjeta es un enlace al perfil. El tamaño lo da quien la contiene.
 */
export function PetCard({ animal, age, photoSizes }: PetCardProps) {
  return (
    <Link href={`/mis-mascotas/${animal.id}`} className={styles.link}>
      <PetPhoto
        id={animal.id}
        name={animal.name}
        url={animal.photoUrl}
        largeUrl={animal.photoLargeUrl}
        sizes={photoSizes}
        className={styles.photo}
      />
      <span className={styles.glass}>
        <span className={styles.text}>
          <h2 className={styles.name} title={animal.name}>
            {animal.name}
          </h2>
          {age ? <span className={styles.meta}>{age}</span> : null}
        </span>
        <span className={styles.go} aria-hidden="true">
          <Icon name="arrowRight" />
        </span>
      </span>
      <span className={styles.species}>
        <Icon name={speciesIcon(animal.careGroup)} />
        {speciesLabel(animal, getMessages().myPets.uncertainSpecies)}
      </span>
    </Link>
  );
}
