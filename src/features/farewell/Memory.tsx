import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { candlesLit } from "@/domain/animals/altar";
import { formatMicrochip } from "@/domain/animals/microchip";
import { lifeYears } from "@/domain/animals/remembrance";
import { AltarScene } from "@/features/altar/AltarScene";
import { LightCandles } from "@/features/altar/LightCandles";
import { CopyButton } from "@/features/animals/CopyButton";
import { speciesIcon } from "@/features/animals/species-icon";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { PhotoCarousel, PhotoDots, PhotoThumb } from "@/features/gallery/Gallery";
import type { PhotoView } from "@/features/gallery/gallery-context";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { Altar } from "@/server/altar";
import type { AnimalDetail } from "@/server/animals";
import { ArrivalToast } from "./ArrivalToast";
import styles from "./Farewell.module.css";
import { MemoryOptions } from "./MemoryOptions";

/** Fotos en «Sus fotos»; las demás están en su pestaña. */
const SHOWN_PHOTOS = 8;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * El perfil de quien falleció (maquetas del hito 5 y del altar): su foto o su
 * altar, sus años, las palabras de despedida y todo su historial. Sin
 * «Registrar» ni publicidad.
 */
export function Memory({
  animal,
  altar,
  photos,
  notice,
  altarRemoved,
  tabs,
}: {
  animal: AnimalDetail;
  altar: Altar | null;
  photos: PhotoView[];
  notice?: string;
  /** Se acaba de quitar el altar. */
  altarRemoved: boolean;
  tabs: (summary: ReactNode) => ReactNode;
}) {
  const t = getMessages().farewell.memory;
  const profile = getMessages().animalProfile;
  const altarText = getMessages().altar;
  const years = lifeYears(animal.birthDate, animal.deceasedOn);
  const altarHref = `/mis-mascotas/${animal.id}/altar` as const;
  const date = (iso: string | null, precision: AnimalDetail["birthDatePrecision"]) =>
    iso && precision ? (precision === "year" ? iso.slice(0, 4) : capitalize(formatRecordDate(iso, precision, "short"))) : null;
  const facts: [string, ReactNode][] = [
    [t.born, date(animal.birthDate, animal.birthDatePrecision)],
    [t.died, date(animal.deceasedOn, animal.deceasedPrecision)],
    [t.breed, animal.breed],
    [profile.marks, animal.marks],
    [profile.alerts, animal.alerts],
    [
      profile.microchip,
      animal.microchip ? (
        <span className={styles.chip}>
          {formatMicrochip(animal.microchip)}
          <CopyButton text={animal.microchip} />
        </span>
      ) : null,
    ],
    [t.photos, photos.length > 0 ? getMessages().gallery.count(photos.length) : null],
  ];
  const shownFacts = facts.filter(([, value]) => value !== null);
  /** Con altar, los botones de arriba son los del altar: agregar fotos va junto a «Sus fotos». */
  const addHere = altar !== null && animal.canKeep;
  const lit = altar !== null && candlesLit(altar.candlesLitAt, new Date());

  const intro = (
    <>
      <div>
        <h1 className={styles.name}>{animal.name}</h1>
        {years ? <p className={styles.years}>{years}</p> : null}
      </div>
      {animal.farewellWords ? <blockquote className={styles.words}>{animal.farewellWords}</blockquote> : null}
      {notice ? (
        <Alert tone="success" announce="polite">
          {notice}
        </Alert>
      ) : null}
      {animal.canKeep ? (
        <div className={styles.actions}>
          {altar ? (
            <>
              {altar.candles > 0 ? <LightCandles animalId={animal.id} candles={altar.candles} lit={lit} /> : null}
              <ButtonLink href={altarHref} variant="secondary" block="mobile">
                <Icon name="pencil" />
                {altarText.edit}
              </ButtonLink>
            </>
          ) : (
            <>
              <AddPhoto animalId={animal.id} look="memory" />
              <ButtonLink href={altarHref} variant="secondary" block="mobile">
                <Icon name="flame" />
                {altarText.add}
              </ButtonLink>
            </>
          )}
        </div>
      ) : null}
    </>
  );

  const history = tabs(
    <div className={styles.summary}>
      {shownFacts.length > 0 ? (
        <dl className={styles.facts} aria-label={t.details}>
          {shownFacts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {photos.length > 0 || addHere ? <h2 className={styles.heading}>{t.photosTitle}</h2> : null}
      {photos.length > 0 ? (
        <ul role="list" className={styles.photos}>
          {photos.slice(0, SHOWN_PHOTOS).map((photo) => (
            <li key={photo.id}>
              <PhotoThumb id={photo.id} label={photo.title} />
              {photo.iso.slice(0, 4)}
            </li>
          ))}
        </ul>
      ) : null}
      {addHere ? (
        <div className={styles.actions}>
          <AddPhoto animalId={animal.id} look="memory" />
        </div>
      ) : null}
    </div>,
  );

  const bar = (
    <div className={styles.bar}>
      <Link href="/mis-mascotas/anteriores" className={styles.round} aria-label={t.back}>
        <Icon name="arrowLeft" />
      </Link>
      {animal.isTutor ? <MemoryOptions animalId={animal.id} /> : null}
    </div>
  );

  return (
    <div className={`${styles.memory} enterCalm`}>
      <ArrivalToast message={altarRemoved ? altarText.removed : null} />
      {altar ? null : bar}
      {altar ? (
        <>
          <AltarScene
            design={altar}
            lit={lit}
            pet={{ name: animal.name, photos: photos.map((photo) => photo.large), icon: speciesIcon(animal.careGroup) }}
            top={bar}
          />
          <div className={styles.layout} data-altar="">
            <div className={styles.layoutPart}>{intro}</div>
            <div className={styles.layoutPart}>{history}</div>
          </div>
        </>
      ) : (
        <div className={styles.layout}>
          <div>
            <div className={styles.hero}>
              <PhotoCarousel className={styles.photo} showAge />
            </div>
            <PhotoDots />
          </div>
          <div className={styles.layoutPart}>
            {intro}
            {history}
          </div>
        </div>
      )}
    </div>
  );
}
