import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./PetFillers.module.css";

/** «Registrar mascota» para cerrar un hueco del mosaico. Su lugar y su tamaño los da quien la usa. */
export function AddPet() {
  return (
    <Link href="/mis-mascotas/nueva" className={styles.add}>
      <Icon name="plus" />
      {getMessages().myPets.add}
    </Link>
  );
}

/** Entrada a Recuerdos. */
export function MemoriesCard({ count }: { count: number }) {
  const t = getMessages().farewell.past;
  return (
    <Link href="/mis-mascotas/anteriores" className={styles.memories}>
      <span className={styles.heart}>
        <Icon name="heart" />
      </span>
      <span className={styles.memoriesText}>
        <span className={styles.memoriesTitle}>{t.title}</span>
        <span>{t.cardHint(count)}</span>
      </span>
      <Icon name="chevronRight" className={styles.chevron} />
    </Link>
  );
}
