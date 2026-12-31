import type { ReactNode } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { type CareArtKind, CareSpot } from "@/features/health/CareArt";
import { getMessages } from "@/i18n";
import styles from "./NextUp.module.css";

type NextEmptyProps = {
  title: string;
  icon: IconName;
  /** Con icono 3D en lugar del de línea. */
  art?: CareArtKind;
  kicker?: boolean;
  action: ReactNode;
  children: ReactNode;
};

/** «Lo que sigue» cuando no hay nada pendiente: dice cómo están las cosas y ofrece qué hacer. */
export function NextEmpty({ title, icon, art, kicker = true, action, children }: NextEmptyProps) {
  const t = getMessages().home.next;
  return (
    <section aria-label={kicker ? t.title : title} className={`${styles.card} ${styles.empty}`}>
      <div className={styles.emptyHead}>
        <div>
          {kicker ? <p className={styles.kicker}>{t.title}</p> : null}
          <h2 className={styles.emptyTitle}>{title}</h2>
        </div>
        {art ? (
          <CareSpot kind={art} />
        ) : (
          <span className={`${styles.icon} grain`} aria-hidden="true">
            <Icon name={icon} />
          </span>
        )}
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
