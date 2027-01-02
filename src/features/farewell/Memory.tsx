import type { ReactNode } from "react";
import { Alert } from "@/design-system/patterns";
import { candlesLit, firstAltar, toysFor } from "@/domain/animals/altar";
import { AltarBoard } from "@/features/altar/AltarBoard";
import { speciesIcon } from "@/features/animals/species-icon";
import { characterOf, missingLook } from "@/features/characters/character";
import { PhotoCarousel } from "@/features/gallery/Gallery";
import type { PhotoView } from "@/features/gallery/gallery-context";
import { LandscapeColumn, LandscapeColumns } from "@/features/shell/Landscape";
import { getMessages } from "@/i18n";
import type { Altar } from "@/server/altar";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";
import styles from "./Memory.module.css";
import { PetDetails } from "./PetDetails";
import { PhotoStrip } from "./PhotoStrip";
import { ReturnPet } from "./ReturnPet";

/** Palabras que ya no caben en grande. */
const LONG_WORDS = 140;

/**
 * El perfil de quien falleció (maqueta aprobada el 1 ene 2027): su altar o su
 * foto sobre la noche, sus años, las palabras de despedida, sus fotos, sus datos
 * y todo su historial. Sin «Registrar» ni publicidad.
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
  const from = animal.birthDate?.slice(0, 4);
  const to = animal.deceasedOn?.slice(0, 4);
  const span = from && to && from !== to ? t.years(from, to) : (to ?? from);
  const years = span && lived ? `${span}, ${lived.charAt(0).toLowerCase()}${lived.slice(1)}` : (span ?? lived);
  const words = animal.farewellWords;

  return (
    <AltarBoard
      // Al llegar para arreglarlo, el editor se abre aunque Next conserve la página anterior.
      key={String(startEditing)}
      animalId={animal.id}
      pet={{ name: animal.name, photos: photos.map((photo) => photo.large), icon: speciesIcon(animal.careGroup), character: characterOf(animal) }}
      altar={altar}
      lit={altar !== null && candlesLit(altar.candlesLitAt, new Date())}
      first={firstAltar(animal.careGroup)}
      toys={toysFor(animal.careGroup)}
      canKeep={animal.canKeep}
      startEditing={startEditing && animal.canKeep}
      unknownLook={missingLook(animal) !== null}
      photo={<PhotoCarousel className={styles.photo} showAge />}
      intro={
        <>
          <h1 className={styles.name}>{animal.name}</h1>
          {years ? <p className={styles.years}>{years}</p> : null}
          {words ? (
            <blockquote className={styles.words} data-long={words.length > LONG_WORDS || undefined}>
              «{words}»
            </blockquote>
          ) : null}
          {pending ? (
            <Alert tone="warning" announce="polite">
              {pending}
            </Alert>
          ) : null}
        </>
      }
    >
      <LandscapeColumns wide>
        <LandscapeColumn>
          <PhotoStrip animalId={animal.id} photos={photos} canAdd={animal.canKeep} />
          <div className={styles.tabs}>{tabs}</div>
        </LandscapeColumn>
        <LandscapeColumn>
          <PetDetails animal={animal} conditions={conditions} editHref={animal.canKeep ? `/mis-mascotas/${animal.id}/editar` : undefined} />
          {animal.isTutor ? (
            <div className={styles.undo}>
              <ReturnPet animalId={animal.id} />
            </div>
          ) : null}
        </LandscapeColumn>
      </LandscapeColumns>
    </AltarBoard>
  );
}
