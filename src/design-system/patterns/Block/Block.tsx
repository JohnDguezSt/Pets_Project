import type { ReactNode } from "react";
import styles from "./Block.module.css";

export type BlockTone = "tint" | "cool" | "accent" | "white" | "ink" | "adopted" | "soft";

/** Bloque de color con esquinas amplias: agrupa datos, campos o acciones en ventanas y detalles. */
export function Block({
  tone = "white",
  title,
  id,
  className,
  children,
}: {
  tone?: BlockTone;
  title?: string;
  /** Con título: identificador único en la página, para nombrar la sección. */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={className ? `${styles.block} ${className}` : styles.block}
      data-tone={tone}
      aria-labelledby={title && id ? id : undefined}
    >
      {title ? (
        <h3 id={id} className={styles.title}>
          {title}
        </h3>
      ) : null}
      {children}
    </section>
  );
}

/** Datos en renglones: el nombre a la izquierda y el valor a la derecha. */
export function Facts({ rows }: { rows: readonly { label: string; value: ReactNode }[] }) {
  return (
    <dl className={styles.facts}>
      {rows.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
