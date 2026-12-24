"use client";

import { useRef, useState, useTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Blob } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { type PhotoDraft, PhotoWindow } from "./PhotoWindow";
import { readTakenOn } from "./photo-date";
import { type EditablePhoto, openPhoto } from "./reduce-photo";
import styles from "./LiveCard.module.css";

/** Lo que se sabe hasta ahora de la mascota, ya en palabras. */
export type LivePet = { name: string; species?: string; icon: IconName; detail: string };

/** Foto elegida en la tarjeta; se envía con el formulario. */
export type FormPhoto = PhotoDraft & { takenOn: string | null; reframe: boolean };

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
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<EditablePhoto | null>(null);
  const origin = useRef<{ takenOn: string | null; reframe: boolean }>({ takenOn: null, reframe: false });
  const [opening, startOpening] = useTransition();
  const [failed, setFailed] = useState(false);

  const show = (load: () => Promise<{ opened: EditablePhoto | null; takenOn: string | null }>, reframe: boolean) => {
    setFailed(false);
    startOpening(async () => {
      const { opened, takenOn } = await load().catch(() => ({ opened: null, takenOn: null }));
      if (opened) {
        origin.current = { takenOn, reframe };
        setOpen(opened);
      } else setFailed(true);
    });
  };

  const choose = () => input.current?.click();
  const start = () => {
    // Con foto guardada se abre directo en el encuadre; ahí mismo se puede elegir otra.
    if (!saved || photo) return choose();
    show(async () => {
      const response = await fetch(saved.source);
      return { opened: response.ok ? await openPhoto(await response.blob()) : null, takenOn: null };
    }, true);
  };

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
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        data-testid="form-photo"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Permite elegir otra vez la misma foto.
          event.currentTarget.value = "";
          if (!file) return;
          show(async () => {
            const [opened, takenOn] = await Promise.all([openPhoto(file), readTakenOn(file)]);
            return { opened, takenOn };
          }, false);
        }}
      />
      <PhotoWindow
        photo={open}
        opening={opening}
        onChooseOther={choose}
        onClose={() => setOpen(null)}
        onUse={(draft) => {
          if (photo) URL.revokeObjectURL(photo.url);
          onPhoto({ ...draft, ...origin.current });
          setOpen(null);
        }}
      />
    </div>
  );
}
