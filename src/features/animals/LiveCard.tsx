import type { ReactNode } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { FormButton, fullField } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import { PetBadge } from "./PetBadge";
import styles from "./AnimalForm.module.css";
import type { PhotoPicker } from "./useFormPhoto";

/** Lo que se sabe hasta ahora de la mascota, ya en palabras; null si falta. */
export type LivePet = {
  name: string;
  /** Raza o, sin ella, especie. */
  kind: string;
  icon: IconName;
  age: string | null;
  birth: string | null;
  sex: string | null;
  sterilized: string | null;
  female: boolean;
  /** Su personaje, si ya se sabe su tipo y su color. */
  character: string | null;
  /** Ya hay señas o microchip. */
  identity: boolean;
  /** Ya hay algo en «Lo que hay que saber». */
  handling: boolean;
  /** El nombre de su primer contacto de emergencia. */
  contact: string | null;
  arrived: string | null;
};

function Hero({ url, icon }: { url?: string; icon: IconName }) {
  return (
    <div className={styles.hero}>
      {url ? (
        // Vista local (blob:) o foto privada: no pasa por la optimización de Next.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={url} src={url} alt="" className="enter" />
      ) : (
        <Icon key={icon} name={icon} className="enter" />
      )}
    </div>
  );
}

function PhotoResult({ picker, later }: { picker: PhotoPicker; later: boolean }): ReactNode {
  const t = getMessages().animalForm.page;
  if (picker.failed) {
    return (
      <p className={`${styles.photoNote} enter`} role="alert">
        {t.photoUnreadable}
      </p>
    );
  }
  return later ? (
    <p className={`${styles.photoNote} enter`} role="status">
      {t.photoLater}
    </p>
  ) : null;
}

type PhotoProps = {
  /** La recién elegida o la guardada. */
  url?: string;
  /** Cambió una foto que ya estaba guardada: falta guardar. */
  later: boolean;
  picker: PhotoPicker;
};

/** Cómo va quedando la mascota mientras se escribe, en el panel. */
export function LiveCard({ pet, url, later, picker }: PhotoProps & { pet: LivePet }) {
  const t = getMessages().animalForm.page;
  const words = getMessages().animalProfile;
  /** Solo lo que ya se sabe: se va llenando. */
  const facts = [
    [words.age, pet.age],
    [words.birth, pet.birth],
    [words.sex, pet.sex],
    [pet.female ? words.sterilizedFemale : words.sterilized, pet.sterilized],
  ].filter(([, value]) => value);
  return (
    <>
      <div className={styles.card}>
        <div className={styles.cover} data-empty={url ? undefined : ""}>
          <Hero url={url} icon={url ? pet.icon : "camera"} />
        </div>
        <PetBadge name={pet.name || t.previewName} text={pet.kind || t.previewKind} />
      </div>
      <div className={styles.info}>
        {facts.length > 0 ? (
          <dl className={styles.facts}>
            {facts.map(([label, value]) => (
              <div key={label} className={`${styles.fact} enter`}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <FormButton look="outline" busy={picker.opening} pendingLabel={getMessages().animalPhoto.opening} onClick={picker.start}>
          <Icon name="camera" />
          {url ? t.changePhoto : t.addPhoto}
        </FormButton>
        <PhotoResult picker={picker} later={later} />
      </div>
    </>
  );
}

/** «Su foto» dentro de un grupo: en celular no hay panel. */
export function PhotoField({ url, later, canReframe, picker }: PhotoProps & { canReframe: boolean }) {
  const t = getMessages().animalForm.page;
  const words = getMessages().animalPhoto;
  return (
    <div className={`${styles.photoField} ${fullField}`}>
      <Hero url={url} icon="camera" />
      <div className={styles.photoActions}>
        <Button size="sm" loading={picker.opening} loadingLabel={words.opening} onClick={picker.choose}>
          <Icon name="camera" />
          {url ? getMessages().animalForm.changePhoto : t.addPhoto}
        </Button>
        {canReframe ? (
          <Button size="sm" variant="secondary" disabled={picker.opening} onClick={picker.start}>
            <Icon name="crop" />
            {words.reframe}
          </Button>
        ) : null}
      </div>
      <PhotoResult picker={picker} later={later} />
    </div>
  );
}
