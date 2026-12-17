import styles from "./Blob.module.css";

type BlobProps = {
  /** Color sólido de la mancha. */
  tone: "amber" | "teal" | "violet" | "amberSoft" | "ink";
  /** Una de tres siluetas orgánicas. */
  shape?: 1 | 2 | 3;
  /** Posición y tamaño: los decide la página (cada pantalla compone sus manchas). */
  className?: string;
};

/**
 * Mancha decorativa de color sólido. Ocupa el lugar de las ilustraciones
 * hasta que existan (decisión del responsable). Oculta al lector de pantalla.
 */
export function Blob({ tone, shape = 1, className }: BlobProps) {
  return (
    <span
      aria-hidden="true"
      className={className ? `${styles.blob} ${className}` : styles.blob}
      data-tone={tone}
      data-shape={shape}
    />
  );
}
