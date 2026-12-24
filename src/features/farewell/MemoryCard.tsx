"use client";

import { Icon } from "@/design-system/icons";
import { type FormPhoto, useFormPhoto } from "@/features/animals/useFormPhoto";
import { ShelfCandle } from "@/features/altar/ShelfCandle";
import { getMessages } from "@/i18n";
import styles from "./RememberForm.module.css";
import shelf from "./Shelf.module.css";

/** Lo que se sabe hasta ahora de quien se recuerda. */
export type LiveMemory = { name: string; years: string | null; words: string };

/** Su marco en la repisa (escritorio): se llena con su foto, su nombre, sus años y las palabras. */
export function MemoryCard({ pet, photo, onPhoto }: { pet: LiveMemory; photo: FormPhoto | null; onPhoto: (photo: FormPhoto) => void }) {
  const t = getMessages().farewell.remember.page;
  const form = getMessages().animalForm.page;
  const { start, opening, failed, picker } = useFormPhoto({ photo, onPhoto });
  return (
    <div className={`${styles.card} toneInk`}>
      <div className={styles.stand}>
        <div className={shelf.scene}>
          <ShelfCandle height={64} lit beat={0} className={shelf.candle} />
          {photo ? (
            <button type="button" className={shelf.frame} aria-label={form.changePhoto} disabled={opening} onClick={start}>
              {/* Vista local (blob:): no pasa por la optimización de Next. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={photo.url} src={photo.url} alt="" className="enterCalm" />
            </button>
          ) : (
            <button type="button" className={shelf.vacant} disabled={opening} onClick={start}>
              <Icon name="camera" />
              {opening ? getMessages().animalPhoto.opening : t.addPhoto}
            </button>
          )}
          <ShelfCandle height={90} lit beat={1} className={shelf.candle} />
        </div>
        <span className={styles.ledge} aria-hidden="true" />
        <div className={styles.story}>
          <p className={styles.name}>{pet.name || t.previewName}</p>
          <p className={styles.years}>{pet.years ?? t.previewYears}</p>
          {pet.words ? <p className={`${styles.words} enterCalm`}>«{pet.words}»</p> : null}
          {failed ? (
            <p className={`${styles.failed} enterCalm`} role="alert">
              {form.photoUnreadable}
            </p>
          ) : null}
        </div>
      </div>
      {picker}
    </div>
  );
}
