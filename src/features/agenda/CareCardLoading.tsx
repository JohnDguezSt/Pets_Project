import { Carved, Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./CareCard.module.css";

/** La tarjeta mientras llegan los cuidados: el título ya está, la lista en esqueleto. */
export function CareCardLoading({ className }: { className?: string }) {
  const { title } = getMessages().home.nextCare;
  return (
    <Carved className={className ? `${styles.card} ${className}` : styles.card} aria-label={title}>
      <div className={styles.head}>
        <h2 className={styles.title}>{title}</h2>
      </div>
      <div className={styles.list} aria-hidden="true">
        {[1, 2, 3, 4].map((row) => (
          <Skeleton key={row} onCard className={styles.skeletonRow} />
        ))}
      </div>
    </Carved>
  );
}
