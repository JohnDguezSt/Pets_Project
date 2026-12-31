import { Loading, Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";

/** Las dos tarjetas de una sección mientras llegan sus datos. */
export function CardsLoading() {
  return (
    <Loading label={getMessages().ui.loadingForm} className={styles.cards}>
      <Skeleton className={styles.cardLoading} />
      <Skeleton className={styles.cardLoading} />
    </Loading>
  );
}
