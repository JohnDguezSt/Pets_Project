import type { CareSource } from "@/domain/care/catalog";
import { getMessages } from "@/i18n";
import styles from "./Harmful.module.css";

/** De dónde sale un aviso, siempre a la vista (pedido del responsable, 29 dic 2026). */
export function Sources({ list }: { list: readonly CareSource[] }) {
  return (
    <span className={styles.sources}>
      {getMessages().feeding.notes.sources}
      {list.map(({ name, url }, index) => (
        <span key={url}>
          {index > 0 ? ", " : null}
          <a href={url} target="_blank" rel="noreferrer" aria-label={getMessages().care.source(name)}>
            {name}
          </a>
        </span>
      ))}
    </span>
  );
}
