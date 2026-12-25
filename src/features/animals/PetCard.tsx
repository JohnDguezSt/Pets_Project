import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Carved } from "@/design-system/patterns";
import type { AnimalListItem } from "@/server/animals";
import type { PetNotices } from "./pet-notices";
import { PetNotice } from "./PetNotice";
import { PetPhoto } from "./PetPhoto";
import styles from "./PetCard.module.css";

/**
 * Mascota en el mosaico: su foto en arco con solo el nombre y la edad encima
 * (lo pidió el responsable: nada más sobre la foto), y la flecha encajada en la
 * esquina. Toda la tarjeta es un enlace al perfil. El tamaño lo da quien la
 * contiene.
 */
export function PetCard({
  animal,
  age,
  notice,
  big = false,
  photoSizes,
}: {
  animal: AnimalListItem;
  /** Edad ya formateada, o null si no hay fecha de nacimiento (no se muestra nada). */
  age: string | null;
  notice: PetNotices[string];
  big?: boolean;
  /** Atributo `sizes` de la foto, según el lugar de la tarjeta. */
  photoSizes: string;
}) {
  return (
    <Link href={`/mis-mascotas/${animal.id}`} className={styles.link} data-big={big || undefined}>
      <Carved as="div" mask className={styles.shape}>
        <div data-photo className={styles.frame}>
          <PetPhoto
            id={animal.id}
            name={animal.name}
            url={animal.photoUrl}
            largeUrl={animal.photoLargeUrl}
            sizes={photoSizes}
            className={styles.photo}
          />
        </div>
        <div className={styles.text}>
          <h2 className={styles.name} title={animal.name}>
            {animal.name}
          </h2>
          {age}
        </div>
        <PetNotice notice={notice} className={styles.notice} />
        <span data-cut="pill" className={styles.go} aria-hidden="true">
          <Icon name="arrowRight" />
        </span>
      </Carved>
    </Link>
  );
}
