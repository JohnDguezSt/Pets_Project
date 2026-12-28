import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Carved, CarvedBlob } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./FirstPetPanel.module.css";

/** «Tu primera mascota» en Mis mascotas, con el lugar de la ilustración 3D; mientras llega, dos iconos. */
export function FirstPetPanel() {
  const t = getMessages();
  const { title, text } = t.home.firstPet;
  return (
    <Carved className={styles.panel} aria-label={title}>
      <CarvedBlob className={styles.art}>
        <Icon name="dog" className={styles.artBig} />
        <Icon name="cat" className={styles.artSmall} />
      </CarvedBlob>
      <div className={styles.inner}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.text}>{text}</p>
        <Link href="/mis-mascotas/nueva" className={styles.solid}>
          <Icon name="plus" />
          {t.myPets.add}
        </Link>
      </div>
    </Carved>
  );
}
