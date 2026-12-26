import type { ReactNode } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Carved } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { FormButton, fullField } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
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
};

function Hero({ url, icon }: { url?: string; icon: IconName }) {
  return (
    <Carved as="div" mask className={styles.hero}>
      <div data-photo="" className={styles.frame}>
        {url ? (
          // Vista local (blob:) o foto privada: no pasa por la optimización de Next.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={url} src={url} alt="" className="enter" />
        ) : (
          <Icon key={icon} name={icon} className="enter" />
        )}
      </div>
    </Carved>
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
  const facts: [IconName, string, string | null][] = [
    ["cake", words.age, pet.age],
    ["calendar", words.birth, pet.birth],
    ["venusAndMars", words.sex, pet.sex],
    ["shieldCheck", pet.female ? words.sterilizedFemale : words.sterilized, pet.sterilized],
  ];
  return (
    <>
      <Hero url={url} icon={url ? pet.icon : "camera"} />
      <div className={styles.info}>
        <p className={styles.caption}>{t.previewHint}</p>
        <p className={styles.name}>{pet.name || t.previewName}</p>
        <p className={styles.kind}>{pet.kind || t.previewKind}</p>
        <dl className={styles.facts}>
          {facts.map(([icon, label, value]) => (
            <div key={icon} className={styles.fact}>
              <dt>
                <Icon name={icon} />
                {label}
              </dt>
              <dd>{value ?? t.noData}</dd>
            </div>
          ))}
        </dl>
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
