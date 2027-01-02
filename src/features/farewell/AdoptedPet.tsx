import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { speciesIcon } from "@/features/animals/species-icon";
import type { PhotoView } from "@/features/gallery/gallery-context";
import { formatRecordDate } from "@/features/health/format";
import { Landscape, LandscapeColumn, LandscapeColumns } from "@/features/shell/Landscape";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";
import styles from "./Memory.module.css";
import { PetDetails } from "./PetDetails";
import { PhotoStrip } from "./PhotoStrip";
import { Polaroid } from "./Polaroid";
import { ReturnPet } from "./ReturnPet";
import { themOf } from "./them";

/**
 * El perfil de quien fue adoptada (maqueta aprobada el 1 ene 2027): su foto
 * colgada bajo el cielo de la mañana, y lo que se conserva. Se consulta, pero ya
 * no cambia.
 */
export function AdoptedPet({
  animal,
  conditions,
  photos,
  counts,
  timeZone,
  pending,
  tabs,
}: {
  animal: AnimalDetail;
  conditions: readonly Condition[];
  photos: PhotoView[];
  counts: { records: number; photos: number; documents: number };
  timeZone: string;
  /** Lo que falta por hacer tras guardar. */
  pending: string | null;
  /** Salud, Fotos y Documentos. */
  tabs: ReactNode;
}) {
  const t = getMessages().farewell.past;
  const day = animal.archivedAt ? toIsoDate(todayIn(timeZone, new Date(animal.archivedAt))) : null;
  return (
    <Landscape
      kind="pet"
      sky="morning"
      calm
      back={{ href: "/mis-mascotas/anteriores?ver=adoptados", label: getMessages().farewell.memory.back }}
      scene={
        <div className={styles.hung}>
          <span className={styles.swing}>
            <Polaroid
              plain
              pet={{
                name: animal.name,
                icon: speciesIcon(animal.careGroup),
                photo: animal.photoUrl,
                photoLarge: null,
                them: themOf(animal),
                since: day && formatRecordDate(day, "day", "short").replace(/^\d+ /, ""),
              }}
            />
          </span>
        </div>
      }
      beside={
        <div className={styles.home}>
          <h1 className={`${styles.name} ${styles.homeName}`}>{animal.name}</h1>
          <p className={styles.since}>{day ? t.newHomeSince(formatRecordDate(day, "day")) : t.newHome}</p>
          {animal.isTutor ? (
            <div className={styles.homeActions}>
              <ReturnPet animalId={animal.id} adopted={animal.name} />
              <ButtonLink variant="neutral" href={`/mis-mascotas/${animal.id}/ficha`}>
                <Icon name="filePdf" />
                {t.report}
              </ButtonLink>
            </div>
          ) : null}
          {pending ? (
            <Alert tone="warning" announce="polite">
              {pending}
            </Alert>
          ) : null}
        </div>
      }
    >
      <LandscapeColumns wide>
        <LandscapeColumn>
          <PhotoStrip animalId={animal.id} photos={photos} canAdd={false} />
          <div className={styles.tabs}>{tabs}</div>
        </LandscapeColumn>
        <LandscapeColumn>
          <div className={styles.kept}>
            <Block tone="soft">
              <div className={styles.cardHead}>
                <h2>{t.keptTitle}</h2>
              </div>
              <dl className={styles.counts}>
                {(["records", "photos", "documents"] as const).map((key) => (
                  <div key={key}>
                    <dt>{t.kept[key](counts[key])}</dt>
                    <dd>{counts[key]}</dd>
                  </div>
                ))}
              </dl>
            </Block>
          </div>
          <PetDetails animal={animal} conditions={conditions} />
        </LandscapeColumn>
      </LandscapeColumns>
    </Landscape>
  );
}
