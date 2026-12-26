import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import type { Adopted } from "./past";
import styles from "./Polaroid.module.css";

/** Su foto instantánea, cuadrada y completa, con el sello «Adoptado». */
export function Polaroid({ pet }: { pet: Pick<Adopted, "name" | "icon" | "photo" | "photoLarge" | "them" | "since"> }) {
  const t = getMessages().farewell.past;
  return (
    <div className={styles.polaroid}>
      <span className={styles.photo}>
        {pet.photo ? (
          // La foto ya viene en su tamaño y con caché propia (/fotos).
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pet.photo} srcSet={pet.photoLarge ? `${pet.photo} 320w, ${pet.photoLarge} 1200w` : undefined} sizes="16rem" alt="" loading="lazy" />
        ) : (
          <Icon name={pet.icon} />
        )}
      </span>
      <b className={styles.name}>{pet.name}</b>
      <span className={styles.since}>{pet.since ? t.newHomeSince(pet.since) : t.newHome}</span>
      <span className={styles.seal}>{t.seal(pet.them)}</span>
    </div>
  );
}
