import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { milestoneSlug } from "@/domain/celebrations/celebrations";
import { milestoneLabel } from "@/features/celebrations/labels";
import { getMessages } from "@/i18n";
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
  const { years, months, more, needsDate } = sections;
  const addHref = (slug: string) => `/mis-mascotas/${animalId}/foto?festejo=${slug}`;
  const titleOf = (id: string) => views.find((view) => view.id === id)?.title ?? "";

  if (!canEdit && views.length === 0) return <p className={styles.empty}>{t.emptyReadOnly}</p>;
  return (
    <div className={styles.sections}>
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
                  <PhotoThumb id={tile.photoId} label={milestoneLabel(tile.milestone)} fresh={tile.fresh} />
                ) : canEdit ? (
                  <Link
                    href={addHref(milestoneSlug(tile.milestone))}
                    className={styles.add}
                    aria-label={t.addFor(milestoneLabel(tile.milestone))}
                  >
                    <Icon name="camera" />
                    {t.add}
                  </Link>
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
                    <PhotoThumb id={tile.photoId} label={label} />
                  ) : tile.reached && canEdit ? (
                    <Link href={addHref(milestoneSlug(tile.milestone))} className={styles.add} aria-label={t.addFor(label)}>
                      <Icon name="camera" />
                    </Link>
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
                <PhotoThumb id={photo.id} label={titleOf(photo.id)} />
              </li>
            ))}
            {canEdit ? (
              <li>
                <Link href={`/mis-mascotas/${animalId}/foto?nueva=1`} className={styles.add} aria-label={t.addPhoto}>
                  <Icon name="plus" />
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
