import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { milestoneSlug } from "@/domain/celebrations/celebrations";
import { milestoneLabel } from "@/features/celebrations/labels";
import { getMessages } from "@/i18n";
import { AddPhoto } from "./AddPhoto";
import { EventThumb, PhotoMark, PhotoThumb, PickTile } from "./Gallery";
import type { PhotoView } from "./gallery-context";
import { PhotoFilter, type PhotoFilterValue } from "./PhotoFilter";
import type { GallerySections } from "./views";
import styles from "./Gallery.module.css";

/** Pestaña «Fotos» del perfil: todas por fecha, o solo sus cumpleaños y su primer año (maqueta de la galería). */
export function PhotosTab({
  animalId,
  name,
  sections,
  views,
  start,
  arrival,
  canEdit,
  canAddDates = canEdit,
}: {
  animalId: string;
  name: string;
  sections: GallerySections;
  views: PhotoView[];
  /** Con qué se abre: «Festejos» si se llega a la foto de uno. */
  start: PhotoFilterValue;
  arrival: string;
  canEdit: boolean;
  /** Puede poner la fecha que falta para sus festejos (en Editar). */
  canAddDates?: boolean;
}) {
  const t = getMessages().gallery;
  const { all, years, months, needsDate, freshId } = sections;

  /** Donde ya no se completan (se fue, o solo se consulta), «Festejos» sin fotos solo confunde. */
  const showEvents = canAddDates || views.some((view) => view.milestone);

  if (!canEdit && views.length === 0) return <p className={styles.empty}>{t.emptyReadOnly}</p>;
  return (
    <div className={styles.sections}>
      <div className={styles.head}>
        <div>
          <h3 className={styles.headTitle}>{t.title}</h3>
          <p className={styles.headCount}>{t.count(views.length)}</p>
        </div>
        {canEdit ? <AddPhoto animalId={animalId} look="tab" /> : null}
      </div>

      <PhotoFilter
        initial={start}
        arrival={arrival}
        all={
          all.length > 0 ? (
            all.map((group) => (
              <section key={group.year}>
                <h4 className={styles.sectionTitle}>{group.year}</h4>
                <ul role="list" className={styles.grid}>
                  {group.tiles.map((tile, index) => (
                    <li key={tile.photoId}>
                      <PhotoThumb id={tile.photoId} label={tile.label} shape={index % 2 === 0 ? 0 : 1} fresh={tile.photoId === freshId} />
                      <span className={styles.day}>{tile.day}</span>
                      <PhotoMark id={tile.photoId} event={tile.event} fresh={tile.photoId === freshId} />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          ) : (
            <div className={styles.none}>
              <h4 className={styles.noneTitle}>{canAddDates ? t.emptyTitle(name) : t.emptyMemoryTitle}</h4>
              <p>{canAddDates ? t.emptyText : t.emptyMemoryText}</p>
              {canEdit ? <AddPhoto animalId={animalId} look="tab" /> : null}
            </div>
          )
        }
        events={
          showEvents ? (
            <>
              {needsDate && canAddDates ? (
                <section className={styles.invite}>
                  <Icon name="cake" />
                  <div>
                    <h4 className={styles.sectionTitle}>{t.noDateTitle}</h4>
                    <p>{t.noDateText}</p>
                  </div>
                  <ButtonLink href={`/mis-mascotas/${animalId}/editar`} variant="secondary" size="sm">
                    {t.noDateAction}
                  </ButtonLink>
                </section>
              ) : null}

              {years ? (
                <section>
                  <h4 className={styles.sectionTitle}>{years.kind === "home" ? t.homeYears : t.birthdays}</h4>
                  <ul role="list" className={styles.years}>
                    {years.tiles.map((tile) => (
                      <li key={tile.milestone.number}>
                        {tile.photos ? (
                          <EventThumb
                            milestone={milestoneSlug(tile.milestone)}
                            label={milestoneLabel(tile.milestone)}
                            event={tile.photos}
                          />
                        ) : canEdit ? (
                          <PickTile milestone={milestoneSlug(tile.milestone)} label={milestoneLabel(tile.milestone)}>
                            <Icon name="camera" />
                            {t.add}
                          </PickTile>
                        ) : (
                          <span className={styles.blank} />
                        )}
                        <div>
                          <b className={styles.yearLabel}>{tile.label}</b>
                          <span className={styles.yearDay}>{tile.photos ? t.count(tile.photos.count) : canEdit ? t.missing : null}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {months ? (
                <section>
                  <h4 className={styles.sectionTitle}>{t.firstYear}</h4>
                  <ul role="list" className={styles.months}>
                    {months.map((tile) => {
                      const label = milestoneLabel(tile.milestone);
                      return (
                        <li key={tile.number}>
                          {tile.photos ? (
                            <EventThumb milestone={milestoneSlug(tile.milestone)} label={label} event={tile.photos} />
                          ) : tile.reached && canEdit ? (
                            <PickTile milestone={milestoneSlug(tile.milestone)} label={label}>
                              <Icon name="camera" />
                            </PickTile>
                          ) : (
                            <span className={styles.blank} />
                          )}
                          <span className={styles.monthLabel}>{tile.number === 12 ? label : t.monthTile(tile.number)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}
            </>
          ) : null
        }
      />
    </div>
  );
}
