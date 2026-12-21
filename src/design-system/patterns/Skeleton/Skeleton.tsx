import type { CSSProperties, ReactNode } from "react";
import { SkeletonMotion } from "../Motion/Motion";
import styles from "./Skeleton.module.css";

type SkeletonProps = {
  /** Forma: bloque (por defecto), línea de texto, píldora o círculo. */
  shape?: "block" | "line" | "pill" | "circle";
  /** Sobre una tarjeta blanca el bloque es un poco más claro. */
  onCard?: boolean;
  /** Tamaño y posición: los decide quien lo usa, igual que el contenido real. */
  className?: string;
  /** Solo para anchos de línea (p. ej. «60%»), que varían para no verse en serie. */
  width?: CSSProperties["inlineSize"];
};

/** Bloque que ocupa el lugar de un dato mientras llega. Oculto al lector de pantalla. */
export function Skeleton({ shape = "block", onCard = false, className, width }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={className ? `${styles.skeleton} ${className}` : styles.skeleton}
      data-shape={shape === "block" ? undefined : shape}
      data-on-card={onCard || undefined}
      style={width ? { inlineSize: width } : undefined}
    />
  );
}

/**
 * Zona que está cargando: el lector de pantalla oye `label` una sola vez
 * («Cargando tus mascotas») en lugar de recorrer bloques vacíos. Los
 * esqueletos de dentro ya están ocultos para él; lo demás (botones, títulos)
 * se lee normal.
 */
export function Loading({
  label,
  className,
  children,
  ...data
}: {
  label: string;
  className?: string;
  children: ReactNode;
} & { [key: `data-${string}`]: string | boolean | undefined }) {
  return (
    <SkeletonMotion>
      <div className={className} {...data}>
        <span role="status" className="visuallyHidden">
          {label}
        </span>
        {children}
      </div>
    </SkeletonMotion>
  );
}

/** Clase para lo que reemplaza a un esqueleto: entra con un fundido corto. */
export const appear = styles.appear;
