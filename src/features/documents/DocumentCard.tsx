import { Icon } from "@/design-system/icons";
import { EntryRow } from "@/features/health/EntryRow";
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
    <EntryRow
      onClick={onOpen}
      compact
      fresh={fresh}
      lead={
        <span className={styles.sheetIcon} aria-hidden="true">
          <Icon name="fileText" />
        </span>
      }
      title={item.title}
    >
      <span>{[item.detail, item.contents].filter(Boolean).join(" · ")}</span>
      {item.link && !hideLink ? (
        <span className={styles.cardLink}>
          <Icon name={item.link.icon} size="sm" />
          {item.link.text}
        </span>
      ) : null}
    </EntryRow>
  );
}
