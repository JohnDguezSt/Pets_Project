import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./QuickActions.module.css";

/** Marco de la tarjeta: igual con las acciones y mientras cargan. */
export function QuickActionsCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={className ? `${styles.card} ${className}` : styles.card} aria-labelledby="quick-actions-title">
      <div className={styles.head}>
        <Icon name="zap" className={styles.icon} />
        <h2 id="quick-actions-title" className={styles.title}>
          {getMessages().home.quickActions.title}
        </h2>
      </div>
      {children}
    </section>
  );
}

/** Mientras se sabe qué mascotas hay: el título ya está, los botones en esqueleto. */
export function QuickActionsLoading({ className }: { className?: string }) {
  return (
    <QuickActionsCard className={className}>
      <div className={styles.grid} aria-hidden="true">
        {Object.keys(getMessages().home.quickActions.labels).map((kind) => (
          <Skeleton key={kind} onCard className={styles.skeleton} />
        ))}
      </div>
    </QuickActionsCard>
  );
}
