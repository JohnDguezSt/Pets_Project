import { Loading, Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./FormLoading.module.css";

/**
 * Esqueleto de un formulario mientras se verifica la sesión y llegan sus
 * datos. `card`: en escritorio va en la tarjeta centrada, como el formulario real.
 */
export function FormLoading({ card = false }: { card?: boolean }) {
  return (
    <Loading label={getMessages().ui.loadingForm} className={styles.form} data-card={card || undefined}>
      <div className={styles.bar}>
        <Skeleton shape="circle" className={styles.round} />
        <Skeleton shape="line" width="45%" className={styles.title} />
      </div>
      {(["30%", "40%"] as const).map((width) => (
        <div key={width} className={styles.field}>
          <Skeleton shape="line" width={width} />
          <Skeleton className={styles.input} />
        </div>
      ))}
      <Skeleton shape="pill" className={styles.button} />
    </Loading>
  );
}

/** Esqueleto del formulario que en escritorio ocupa toda la página: tarjeta de foto y tarjetas de datos. */
export function PageFormLoading() {
  return (
    <Loading label={getMessages().ui.loadingForm} className={`${styles.form} ${styles.page}`}>
      <div className={styles.bar}>
        <Skeleton shape="circle" className={styles.round} />
        <Skeleton shape="line" width="45%" className={styles.title} />
      </div>
      <Skeleton className={styles.photo} />
      <div className={styles.cards}>
        <Skeleton className={styles.block} />
        <Skeleton className={styles.block} />
        <Skeleton className={styles.block} />
      </div>
    </Loading>
  );
}
