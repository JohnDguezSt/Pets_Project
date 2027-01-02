import { Block } from "@/design-system/patterns";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { PhotoThumb } from "@/features/gallery/Gallery";
import type { PhotoView } from "@/features/gallery/gallery-context";
import { getMessages } from "@/i18n";
import styles from "./Memory.module.css";

/** Fotos en la tira; las demás están en su pestaña. */
const SHOWN_PHOTOS = 12;

/** «Sus fotos»: una tira que se desliza; al tocar una, se abre en grande. */
export function PhotoStrip({ animalId, photos, canAdd }: { animalId: string; photos: readonly PhotoView[]; canAdd: boolean }) {
  const t = getMessages().farewell.memory;
  if (photos.length === 0 && !canAdd) return null;
  return (
    <Block tone="soft">
      <div className={styles.cardHead}>
        <h2>{t.photosTitle}</h2>
        {photos.length > 0 ? <small>{photos.length}</small> : null}
      </div>
      <ul role="list" className={styles.strip}>
        {canAdd ? (
          <li>
            <AddPhoto animalId={animalId} look="strip" />
          </li>
        ) : null}
        {photos.slice(0, SHOWN_PHOTOS).map((photo) => (
          <li key={photo.id}>
            <PhotoThumb id={photo.id} label={photo.title} />
            {photo.title}
          </li>
        ))}
        {photos.length === 0 ? <li className={styles.stripNote}>{t.noPhotos}</li> : null}
      </ul>
    </Block>
  );
}
