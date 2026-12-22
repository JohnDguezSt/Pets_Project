import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { milestoneSlug } from "@/domain/celebrations/celebrations";
import { milestoneLabel } from "@/features/celebrations/labels";
import { getMessages } from "@/i18n";
import { AddPhoto } from "./AddPhoto";
import { type PhotoView, PhotoThumb } from "./Gallery";
import type { GallerySections } from "./views";
import styles from "./Gallery.module.css";

/** Pestaña «Fotos» del perfil: sus cumpleaños, su primer año y las demás (maqueta de cumpleaños). */
export function PhotosTab({
  animalId,
  sections,
  views,
  canEdit,
}: {
  animalId: string;
  sections: GallerySections;
  views: PhotoView[];
  canEdit: boolean;
}) {
  const t = getMessages().gallery;
  const { years, months, more, needsDate, freshId } = sections;
  const titleOf = (id: string) => views.find((view) => view.id === id)?.title ?? "";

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

      {needsDate && canEdit ? (
        <section className={styles.invite}>
          <Icon name="cake" />
          <div>
            <h3 className={styles.sectionTitle}>{t.noDateTitle}</h3>
            <p>{t.noDateText}</p>
          </div>
          <ButtonLink href={`/mis-mascotas/${animalId}/editar`} variant="secondary" size="sm">
            {t.noDateAction}
          </ButtonLink>
        </section>
      ) : null}

      {years ? (
        <section>
          <h3 className={styles.sectionTitle}>{years.kind === "home" ? t.homeYears : t.birthdays}</h3>
          <ul role="list" className={styles.years}>
            {years.tiles.map((tile) => (
              <li key={tile.milestone.number}>
                {tile.photoId ? (
                  <PhotoThumb id={tile.photoId} label={milestoneLabel(tile.milestone)} fresh={tile.photoId === freshId} />
                ) : canEdit ? (
                  <AddPhoto
                    animalId={animalId}
                    milestone={milestoneSlug(tile.milestone)}
                    look="tile"
                    label={t.addFor(milestoneLabel(tile.milestone))}
                  >
                    <Icon name="camera" />
                    {t.add}
                  </AddPhoto>
                ) : (
                  <span className={styles.blank} />
                )}
                <div>
                  <b className={styles.yearLabel}>{tile.label}</b>
                  <span className={styles.yearDay}>{tile.photoId || !canEdit ? tile.day : t.missing}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {months ? (
        <section>
          <h3 className={styles.sectionTitle}>{t.firstYear}</h3>
          <ul role="list" className={styles.months}>
            {months.map((tile) => {
              const label = milestoneLabel(tile.milestone);
              return (
                <li key={tile.number}>
                  {tile.photoId ? (
                    <PhotoThumb id={tile.photoId} label={label} fresh={tile.photoId === freshId} />
                  ) : tile.reached && canEdit ? (
                    <AddPhoto animalId={animalId} milestone={milestoneSlug(tile.milestone)} look="tile" label={t.addFor(label)}>
                      <Icon name="camera" />
                    </AddPhoto>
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

      {more.length > 0 || canEdit ? (
        <section>
          <h3 className={styles.sectionTitle}>{t.more}</h3>
          <ul role="list" className={styles.grid}>
            {more.map((photo) => (
              <li key={photo.id}>
                <PhotoThumb id={photo.id} label={titleOf(photo.id)} fresh={photo.id === freshId} />
              </li>
            ))}
            {canEdit ? (
              <li>
                <AddPhoto animalId={animalId} look="tile" label={t.addOther}>
                  <Icon name="plus" />
                  {t.add}
                </AddPhoto>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
