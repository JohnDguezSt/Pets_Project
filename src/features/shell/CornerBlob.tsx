import { Blob } from "@/design-system/patterns";
import styles from "./CornerBlob.module.css";

/**
 * Mancha violeta suave arriba a la derecha, detrás de las tarjetas de
 * registrar y foto. Solo en escritorio, como en la maqueta (sección 6).
 * Lo que vaya después debe tener `position: relative` para quedar encima.
 */
export function CornerBlob() {
  return <Blob tone="violet" shape={3} className={styles.blob} />;
}
