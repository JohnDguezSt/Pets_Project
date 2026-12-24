"use client";

import { Icon, type IconName } from "@/design-system/icons";
import { Blob } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./LiveCard.module.css";
import { type FormPhoto, useFormPhoto } from "./useFormPhoto";

/** Lo que se sabe hasta ahora de la mascota, ya en palabras. */
export type LivePet = { name: string; species?: string; icon: IconName; detail: string };

/**
 * Tarjeta de la mascota que se arma mientras se escribe (escritorio): foto,
 * especie, nombre, raza y edad. La foto se elige y se encuadra aquí mismo.
 */
export function LiveCard({
  pet,
  saved,
  photo,
  onPhoto,
}: {
  pet: LivePet;
  /** Foto guardada, al editar: para mostrarla (`url`) y para reencuadrarla (`source`). */
  saved?: { url: string; source: string };
  photo: FormPhoto | null;
  onPhoto: (photo: FormPhoto) => void;
}) {
  const t = getMessages().animalForm.page;
  const { start, opening, failed, picker } = useFormPhoto({ source: saved?.source, photo, onPhoto });
  const url = photo?.url ?? saved?.url;
  return (
    <div className={styles.card}>
      {url ? (
        // Vista local (blob:) o foto privada: no pasa por la optimización de Next.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={url} src={url} alt="" className={`${styles.photo} enter`} />
      ) : (
        <>
          <Blob tone="amber" shape={3} className={styles.blob} />
          <span className={styles.circle} aria-hidden="true">
            <Icon key={pet.icon} name={pet.icon} className="enter" />
          </span>
        </>
      )}
      {pet.species ? (
        <span className={`${styles.species} enter`}>
          <Icon name={pet.icon} />
          {pet.species}
        </span>
      ) : null}
      <div className={styles.glass}>
        <p className={styles.name} data-empty={pet.name ? undefined : ""}>
          {pet.name || t.previewName}
        </p>
        <p className={styles.detail}>{pet.detail || t.previewHint}</p>
        <button type="button" className={styles.button} aria-haspopup={saved && !photo ? "dialog" : undefined} disabled={opening} onClick={start}>
          <Icon name="camera" />
          {opening ? getMessages().animalPhoto.opening : url ? t.changePhoto : t.addPhoto}
        </button>
        {failed ? (
          <p className={`${styles.detail} enter`} role="alert">
            {t.photoUnreadable}
          </p>
        ) : saved && photo ? (
          <p className={`${styles.detail} enter`} role="status">
            {t.photoLater}
          </p>
        ) : null}
      </div>
      {picker}
    </div>
  );
}
