import { Icon } from "@/design-system/icons";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import styles from "./Notices.module.css";

/** Cómo se ve un aviso, con una de sus mascotas: es una muestra, no lleva a ningún lado. */
export function NoticePreview({ text, photoUrl, character, calm = false }: { text: string; photoUrl: string | null; character?: string | null; calm?: boolean }) {
  return (
    <div className={styles.preview} data-calm={calm || undefined}>
      <span className={styles.face} aria-hidden="true">
        {photoUrl ? (
          // Foto privada con dirección propia: no pasa por la optimización de Next.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" />
        ) : character ? (
          <CharacterImage character={character} />
        ) : (
          <Icon name={calm ? "flower" : "cake"} />
        )}
      </span>
      <b>{text}</b>
    </div>
  );
}
