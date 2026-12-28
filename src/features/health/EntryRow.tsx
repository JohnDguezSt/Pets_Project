import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./EntryRow.module.css";

/** Círculo punteado: el lugar de la imagen 3D; mientras llega, su icono. */
export function ArtDot({ icon, large = false }: { icon: IconName; large?: boolean }) {
  return (
    <span className={`${styles.art} grain`} data-large={large || undefined} aria-hidden="true">
      <Icon name={icon} />
    </span>
  );
}

/**
 * Renglón blanco y redondo del perfil: qué es, su nombre y su detalle. Lleva a
 * una página (`href`) o abre algo ahí mismo (`onClick`).
 */
export function EntryRow({
  href,
  onClick,
  lead,
  tone,
  kicker,
  title,
  text = false,
  voided = false,
  fresh = false,
  tag,
  children,
}: {
  href?: string;
  onClick?: () => void;
  lead: ReactNode;
  /** `highlight`: lo próximo, en el tono suave. `add`: lo que falta, con «Agregar». */
  tone?: "highlight" | "add";
  kicker?: string;
  title: string;
  /** El título lo escribió la persona y puede ser largo: se corta a 3 líneas. */
  text?: boolean;
  voided?: boolean;
  fresh?: boolean;
  /** Etiqueta a la derecha; si no cabe junto al texto, baja debajo de él. */
  tag?: string;
  children?: ReactNode;
}) {
  const content = (
    <>
      {lead}
      <span className={styles.main}>
        <span className={styles.text}>
          {kicker ? <span className={styles.kicker}>{kicker}</span> : null}
          <span className={styles.title} data-clip={text || undefined}>
            {title}
          </span>
          {children}
        </span>
        {tag ? <span className={styles.tag}>{tag}</span> : null}
      </span>
      {tone === "add" ? (
        <span className={styles.tag}>{getMessages().health.summary.add.label}</span>
      ) : tag ? null : (
        <Icon name="chevronRight" className={styles.chevron} />
      )}
    </>
  );
  const look = {
    className: styles.row,
    "data-tone": tone,
    "data-voided": voided || undefined,
    "data-fresh": fresh || undefined,
  };
  return href ? (
    <Link href={href} {...look}>
      {content}
    </Link>
  ) : (
    <button type="button" aria-haspopup="dialog" onClick={onClick} {...look}>
      {content}
    </button>
  );
}
