import { Loading, Skeleton } from "@/design-system/patterns";
import { NextLoading } from "@/features/home/NextEmpty";
import { getMessages } from "@/i18n";
import { DayArc } from "./DayArc";
import styles from "./AgendaView.module.css";

/** La Agenda mientras llegan los cuidados: el título y el arco ya están. */
export function AgendaLoading() {
  const t = getMessages();
  return (
    <Loading label={t.ui.loading} className={styles.agenda}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t.agenda.title}</h1>
        <Skeleton shape="line" width="7rem" />
      </header>
      <div className={styles.now}>
        <div className={styles.scene}>
          <DayArc />
        </div>
        <div className={styles.next}>
          <NextLoading />
        </div>
      </div>
      <Skeleton className={styles.daySkeleton} />
      <Skeleton shape="pill" className={styles.stateSkeleton} />
      <div className={styles.results}>
        <div className={styles.rows}>
          {[1, 2, 3].map((row) => (
            <Skeleton key={row} className={styles.rowSkeleton} />
          ))}
        </div>
      </div>
    </Loading>
  );
}
