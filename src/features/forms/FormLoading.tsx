import { Loading, Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./FormLoading.module.css";

/** Esqueleto de una ventana como página (o de un formulario corto) mientras llegan sus datos. */
export function FormLoading() {
  return (
    <Loading label={getMessages().ui.loadingForm} className={styles.window}>
      <Skeleton className={styles.head} />
      <Skeleton className={styles.body} />
      <Skeleton shape="pill" className={styles.button} />
    </Loading>
  );
}

/** Esqueleto de un formulario de toda la página (`FormShell`): el panel o la banda y los grupos. */
export function PageFormLoading() {
  return (
    <Loading label={getMessages().ui.loadingForm} className={styles.page}>
      <Skeleton className={styles.panel} />
      <div className={styles.groups}>
        <Skeleton shape="line" width="60%" className={styles.title} />
        <Skeleton className={styles.group} />
        <Skeleton className={styles.group} />
        <Skeleton className={styles.group} />
      </div>
    </Loading>
  );
}
