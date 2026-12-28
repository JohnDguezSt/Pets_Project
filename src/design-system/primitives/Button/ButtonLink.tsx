import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import styles from "./Button.module.css";

type ButtonLinkProps = {
  /** dangerOutline: lleva a una pantalla donde se confirma algo irreversible. */
  variant?: "primary" | "secondary" | "ghost" | "dangerOutline" | "next" | "neutral";
  size?: "sm" | "md";
  /** Ocupa todo el ancho; con "mobile", solo en móvil y tableta (en escritorio, su ancho natural). */
  block?: boolean | "mobile";
  children: ReactNode;
} & Omit<ComponentProps<typeof Link>, "style" | "children">;

/**
 * Enlace con aspecto de botón, para llevar a otra página («Registrar
 * mascota»). Sigue siendo un enlace: se anuncia como tal y abre con Enter.
 */
export function ButtonLink({ variant = "primary", size = "md", block = false, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link
      {...rest}
      className={className ? `${styles.button} ${className}` : styles.button}
      data-variant={variant}
      data-size={size}
      data-block={block || undefined}
    >
      {children}
    </Link>
  );
}
