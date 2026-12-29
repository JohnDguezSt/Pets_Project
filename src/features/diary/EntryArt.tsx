import { Icon } from "@/design-system/icons";
import type { Mood } from "@/domain/diary/diary";
import styles from "./Diary.module.css";
import { Face, type FaceLook } from "./Face";

/** Lo que se ve de un día: su foto con la carita encima, la carita sola o, sin ellas, una nota. */
export function EntryArt({ face, mood, photo, className }: { face: FaceLook; mood: Mood | null; photo: string | null; className?: string }) {
  const own = className ? ` ${className}` : "";
  const art = mood ? <Face look={face} mood={mood} /> : null;
  return photo ? (
    <span className={`${styles.shot}${own}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ya viene a su medida */}
      <img src={photo} alt="" loading="lazy" />
      {art ? <span className={styles.art}>{art}</span> : null}
    </span>
  ) : (
    <span className={`${styles.art}${own}`}>{art ?? <Icon name="stickyNote" />}</span>
  );
}
