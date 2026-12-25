import { Icon } from "@/design-system/icons";
import { Carved, CarvedBlob, Loading, Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./AgendaView.module.css";

/** La Agenda mientras llegan los recordatorios: la banda y el título ya están. */
export function AgendaLoading() {
  const t = getMessages();
  return (
    <Loading label={t.ui.loading} className={styles.agenda}>
      <Carved className={styles.band} aria-label={t.agenda.title}>
        <CarvedBlob shape={1} className={styles.art}>
          <Icon name="calendar" className={styles.artIcon} />
        </CarvedBlob>
        <div className={styles.bandInner}>
          <div className={styles.bandHead}>
            <h1 className={styles.title}>{t.agenda.title}</h1>
          </div>
          <Skeleton className={styles.daySkeleton} />
        </div>
      </Carved>
      <div className={styles.filters}>
        <Skeleton shape="pill" className={styles.controlSkeleton} />
        <Skeleton shape="pill" className={styles.controlSkeleton} />
      </div>
      <div className={styles.loadingRows}>
        <Skeleton className={styles.controlSkeleton} />
        <Skeleton className={styles.groupSkeleton} />
      </div>
    </Loading>
  );
}
