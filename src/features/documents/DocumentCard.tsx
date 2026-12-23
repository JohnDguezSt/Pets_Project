import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./Documents.module.css";
import type { DocumentView } from "./views";

/** Un documento en una lista; al tocarlo se abre en grande. */
export function DocumentCard({
  item,
  fresh = false,
  hideLink = false,
  onOpen,
}: {
  item: DocumentView;
  fresh?: boolean;
  /** Dentro de su propio registro no hace falta decir de cuál es. */
  hideLink?: boolean;
  onOpen: () => void;
}) {
  return (
    <button type="button" className={styles.card} data-fresh={fresh || undefined} aria-haspopup="dialog" onClick={onOpen}>
      <SheetThumb sheet={item.sheets[0]} />
      <span className={styles.cardText}>
        <b className={styles.cardTitle}>{item.title}</b>
        {item.detail ? <span>{item.detail}</span> : null}
        <span>{item.contents}</span>
        {item.link && !hideLink ? (
          <span className={styles.cardLink}>
            <Icon name={item.link.icon} size="sm" />
            {item.link.text}
          </span>
        ) : null}
      </span>
      <Icon name="chevronRight" className={styles.chevron} />
    </button>
  );
}

export function SheetThumb({ sheet }: { sheet: DocumentView["sheets"][number] | undefined }) {
  if (sheet?.thumbnail) {
    // Hoja privada: no pasa por la optimización de Next.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={sheet.thumbnail} alt="" loading="lazy" className={styles.thumb} />;
  }
  return (
    <span className={styles.pdf}>
      <Icon name="fileText" />
      {getMessages().documents.pdf}
    </span>
  );
}
