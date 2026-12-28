import type { ReactNode } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./NextUp.module.css";

/** «Lo que sigue» cuando no hay nada pendiente: dice cómo están las cosas y ofrece qué hacer. */
export function NextEmpty({ title, icon, kicker = true, action, children }: { title: string; icon: IconName; kicker?: boolean; action: ReactNode; children: ReactNode }) {
  const t = getMessages().home.next;
  return (
    <section aria-label={kicker ? t.title : title} className={`${styles.card} ${styles.empty}`}>
      <div className={styles.emptyHead}>
        <div>
          {kicker ? <p className={styles.kicker}>{t.title}</p> : null}
          <h2 className={styles.emptyTitle}>{title}</h2>
        </div>
        <span className={`${styles.icon} grain`} aria-hidden="true">
          <Icon name={icon} />
        </span>
      </div>
      <p>{children}</p>
      {action}
    </section>
  );
}

/** La tarjeta mientras llegan los cuidados. */
export function NextLoading() {
  const { title } = getMessages().home.next;
  return (
    <section aria-label={title} className={`${styles.card} ${styles.empty}`}>
      <h2 className={styles.kicker}>{title}</h2>
      <Skeleton onCard className={styles.bigSkeleton} />
      <Skeleton onCard shape="pill" className={styles.buttonSkeleton} />
    </section>
  );
}
