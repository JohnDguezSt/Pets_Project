import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block, Facts } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { candlesLit, firstAltar, toysFor } from "@/domain/animals/altar";
import { formatMicrochip } from "@/domain/animals/microchip";
import { splitAlerts } from "@/domain/conditions/conditions";
import { lifeYears } from "@/domain/animals/remembrance";
import { AltarBoard } from "@/features/altar/AltarBoard";
import { CopyButton } from "@/features/animals/CopyButton";
import { speciesIcon } from "@/features/animals/species-icon";
import { conditionLabel } from "@/features/conditions/format";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { PhotoCarousel, PhotoThumb } from "@/features/gallery/Gallery";
import type { PhotoView } from "@/features/gallery/gallery-context";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { Altar } from "@/server/altar";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";
import styles from "./Memory.module.css";
import { UndoFarewell } from "./UndoFarewell";

/** Fotos en «Sus fotos»; las demás están en su pestaña. */
const SHOWN_PHOTOS = 8;

/**
 * El perfil de quien falleció (maqueta aprobada el 25 dic 2026): su altar o su
 * foto, sus años, las palabras de despedida, sus fotos y todo su historial.
 * Sin «Registrar» ni publicidad.
 */
export function Memory({
  animal,
  conditions,
  altar,
  photos,
  lived,
  pending,
  startEditing,
  tabs,
}: {
  animal: AnimalDetail;
  conditions: readonly Condition[];
  altar: Altar | null;
  photos: PhotoView[];
  /** «Vivió 13 años», si se saben las dos fechas. */
  lived: string | null;
  /** Lo que falta por hacer tras guardar. */
  pending: string | null;
  /** Llega para arreglar su altar. */
  startEditing: boolean;
  /** Salud, Fotos y Documentos. */
  tabs: ReactNode;
}) {
  const t = getMessages().farewell.memory;
  const profile = getMessages().animalProfile;
  const years = [lifeYears(animal.birthDate, animal.deceasedOn), lived].filter(Boolean).join(" · ");
  const date = (iso: string | null, precision: AnimalDetail["birthDatePrecision"]) =>
    iso && precision ? formatRecordDate(iso, precision, "short") : null;
  const facts: { label: string; value: ReactNode }[] = [
    { label: t.born, value: date(animal.birthDate, animal.birthDatePrecision) },
    { label: t.died, value: date(animal.deceasedOn, animal.deceasedPrecision) },
    { label: t.breed, value: animal.breed },
    { label: profile.marks, value: animal.marks },
    { label: getMessages().conditions.title, value: [...conditions.map(conditionLabel), ...splitAlerts(animal.alerts)].join("\n") },
    {
      label: profile.microchip,
      value: animal.microchip ? (
        <span className={styles.chip}>
          {formatMicrochip(animal.microchip)}
          <CopyButton text={animal.microchip} />
        </span>
      ) : null,
    },
  ];
  const known = facts.filter(({ value }) => value !== null && value !== "");
  const edit = `/mis-mascotas/${animal.id}/despedir`;

  return (
    <AltarBoard
      // Al llegar para arreglarlo, el editor se abre aunque Next conserve la página anterior.
      key={String(startEditing)}
      animalId={animal.id}
      pet={{ name: animal.name, photos: photos.map((photo) => photo.large), icon: speciesIcon(animal.careGroup) }}
      altar={altar}
      lit={altar !== null && candlesLit(altar.candlesLitAt, new Date())}
      first={firstAltar(animal.careGroup)}
      toys={toysFor(animal.careGroup)}
      canKeep={animal.canKeep}
      startEditing={startEditing && animal.canKeep}
      photo={<PhotoCarousel className={styles.photo} showAge />}
      intro={
        <>
          <h1 className={styles.name}>{animal.name}</h1>
          {years ? <p className={styles.years}>{years}</p> : null}
          {animal.farewellWords ? <blockquote className={styles.words}>«{animal.farewellWords}»</blockquote> : null}
          {pending ? (
            <Alert tone="warning" announce="polite">
              {pending}
            </Alert>
          ) : null}
        </>
      }
      aside={
        <>
          <Block tone="white" title={t.details} id="memory-details">
            {known.length > 0 ? <Facts rows={known} /> : <p>{t.noDetails}</p>}
            {animal.isTutor ? (
              <ButtonLink href={edit} variant="secondary">
                <Icon name="pencil" />
                {t.edit}
              </ButtonLink>
            ) : null}
          </Block>
          {animal.isTutor ? <UndoFarewell animalId={animal.id} /> : null}
        </>
      }
    >
      {photos.length > 0 || animal.canKeep ? (
        <Block tone="tint">
          <div className={styles.photosHead}>
            <h2 className={styles.heading}>{t.photosTitle}</h2>
            {animal.canKeep ? <AddPhoto animalId={animal.id} look="memory" /> : null}
          </div>
          {photos.length > 0 ? (
            <ul role="list" className={styles.photos}>
              {photos.slice(0, SHOWN_PHOTOS).map((photo) => (
                <li key={photo.id}>
                  <PhotoThumb id={photo.id} label={photo.title} />
                  {photo.title}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.noPhotos}>{t.noPhotos}</p>
          )}
        </Block>
      ) : null}
      {tabs}
    </AltarBoard>
  );
}
