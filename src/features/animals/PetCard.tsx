import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import type { AnimalSummary } from "@/server/animals";
import { PetPhoto } from "./PetPhoto";
import { speciesIcon } from "./species-icon";
import styles from "./PetCard.module.css";

type PetCardProps = {
  animal: AnimalSummary;
  /** Edad ya formateada, o null si no hay fecha de nacimiento (no se muestra nada). */
  age: string | null;
  /** La primera mascota va destacada (más grande). */
  featured?: boolean;
};

/**
 * Tarjeta de mascota: foto a toda la tarjeta, especie en un chip blanco y
 * un panel difuminado con el nombre (cortado a 2 líneas) y la flecha.
 * Toda la tarjeta es un enlace al perfil.
 */
export function PetCard({ animal, age, featured = false }: PetCardProps) {
  const t = getMessages().myPets;
  const species = animal.speciesUncertain ? `${animal.speciesName}, ${t.uncertainSpecies}` : animal.speciesName;
  return (
    <li className={styles.card} data-featured={featured || undefined}>
      <Link href={`/mis-mascotas/${animal.id}`} className={styles.link}>
        <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.photo} />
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
          {species}
        </span>
      </Link>
    </li>
  );
}

/** La misma tarjeta mientras llegan los datos (maqueta, sección 12): bloque y panel blanco con dos líneas. */
export function PetCardSkeleton({ featured = false, widths }: { featured?: boolean; widths: [string, string] }) {
  return (
    <div className={styles.card} data-featured={featured || undefined}>
      <Skeleton className={styles.photo} />
      <span className={styles.skeletonBar}>
        <Skeleton shape="line" onCard width={widths[0]} className={featured ? styles.skeletonName : undefined} />
        <Skeleton shape="line" onCard width={widths[1]} className={styles.skeletonMeta} />
      </span>
    </div>
  );
}
