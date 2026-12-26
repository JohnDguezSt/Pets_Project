import { ButtonLink } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import type { Adopted } from "./past";
import { Polaroid } from "./Polaroid";
import { RestoreButton } from "./RestoreButton";
import styles from "./Shelf.module.css";

/** Las fotos de quienes fueron adoptados, cada una con su ficha y la opción de traerlos de vuelta. */
export function AdoptedWall({ pets, label }: { pets: readonly Adopted[]; label: string }) {
  const t = getMessages().farewell.past;
  return (
    <ul role="list" aria-label={label} className={styles.wall}>
      {pets.map((pet) => (
        <li key={pet.id}>
          <Polaroid pet={pet} />
          <div className={styles.wallActions}>
            <ButtonLink href={`/mis-mascotas/${pet.id}`} size="sm" className={styles.white} aria-label={`${t.seeRecord}: ${pet.name}`}>
              {t.seeRecord}
            </ButtonLink>
            <RestoreButton animalId={pet.id} name={pet.name} size="sm" className={styles.outline} />
          </div>
        </li>
      ))}
    </ul>
  );
}
