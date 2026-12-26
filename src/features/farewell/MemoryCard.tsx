import { Icon, type IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { ShelfCandle } from "@/features/altar/ShelfCandle";
import type { PhotoPicker } from "@/features/animals/useFormPhoto";
import { FormButton } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import styles from "./MemoryCard.module.css";

/** Lo que se sabe hasta ahora de quien se recuerda. */
export type LiveMemory = { name: string; years: string | null; words: string };

/** Su marco entre dos velas, sobre la repisa. */
function Stand({ url, icon }: { url?: string; icon: IconName }) {
  return (
    <div className={styles.stand} aria-hidden="true">
      <ShelfCandle height={52} lit beat={0} className={styles.candle} />
      <span className={styles.frame}>
        {url ? (
          // Vista local (blob:) o foto privada: no pasa por la optimización de Next.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={url} src={url} alt="" className="enterCalm" />
        ) : (
          <Icon name={icon} />
        )}
      </span>
      <ShelfCandle height={40} lit beat={1} className={styles.candle} />
      <span className={styles.ledge} />
    </div>
  );
}

function PhotoProblem() {
  return (
    <p className={`${styles.failed} enterCalm`} role="alert">
      {getMessages().animalForm.page.photoUnreadable}
    </p>
  );
}

/** Cómo va quedando su recuerdo, en el panel: se llena con su foto, su nombre, sus años y las palabras. */
export function MemoryCard({ pet, url, icon = "camera", picker }: { pet: LiveMemory; url?: string; icon?: IconName; picker?: PhotoPicker }) {
  const t = getMessages().farewell.remember.page;
  return (
    <div className={styles.card}>
      <Stand url={url} icon={icon} />
      <p className={styles.name}>{pet.name || t.previewName}</p>
      <p className={styles.years}>{pet.years ?? t.previewYears}</p>
      <p className={styles.words}>{pet.words ? `«${pet.words}»` : t.previewWords}</p>
      {picker ? (
        <FormButton look="outline" busy={picker.opening} pendingLabel={getMessages().animalPhoto.opening} onClick={picker.start}>
          <Icon name="camera" />
          {url ? getMessages().animalForm.changePhoto : t.addPhoto}
        </FormButton>
      ) : null}
      {picker?.failed ? <PhotoProblem /> : null}
    </div>
  );
}

/** «Su foto» como paso, en celular. */
export function MemoryPhoto({ url, picker }: { url?: string; picker: PhotoPicker }) {
  return (
    <div className={styles.photo}>
      <Stand url={url} icon="camera" />
      <Button loading={picker.opening} loadingLabel={getMessages().animalPhoto.opening} onClick={picker.choose}>
        <Icon name="camera" />
        {url ? getMessages().animalForm.changePhoto : getMessages().farewell.remember.page.addPhoto}
      </Button>
      {picker.failed ? <PhotoProblem /> : null}
    </div>
  );
}
