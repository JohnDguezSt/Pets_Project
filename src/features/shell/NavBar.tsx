"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { isStill } from "@/design-system/still";
import styles from "./NavBar.module.css";

export type NavEntry = {
  key: string;
  icon: IconName;
  label: string;
  /** Sin dirección no es una sección a la que se llega: lleva su propio contenido. */
  href?: "/" | "/mis-mascotas" | "/agenda" | "/cuenta";
  content?: ReactNode;
};

/** Lo que tarda la muesca en llegar a la otra sección. */
const MOVE_MS = 420;

/** Dónde quedó cada menú: cada pantalla dibuja el suyo, y el nuevo arranca donde estaba el anterior. */
const last: Partial<Record<"bottom" | "side", number>> = {};

/**
 * El menú (maqueta limpia, 28 dic 2026): barra oscura con una muesca donde está
 * la sección activa, cuyo icono sube en un círculo. Al cambiar de pantalla la
 * muesca se desliza y el círculo baja y vuelve a subir. `bottom` es el flotante
 * de celular y tableta; `side`, el vertical de computadora, con sus textos.
 */
export function NavBar({
  look,
  label,
  entries,
  current,
  className,
  children,
}: {
  look: "bottom" | "side";
  label?: string;
  entries: readonly NavEntry[];
  current: string;
  className?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const at = entries.findIndex((entry) => entry.key === current && entry.href);
  const Tag = (look === "bottom" ? "nav" : "div") as "nav";

  useLayoutEffect(() => {
    const from = last[look] ?? -1;
    last[look] = at;
    const bar = ref.current;
    if (!bar || from < 0 || at < 0 || from === at || isStill()) return;
    const timing = { duration: MOVE_MS, easing: "linear" } as const;
    const icon = (place: "raised" | "resting", index: number) => bar.querySelector(`[data-${place}="${index}"]`);
    const running = [
      bar.animate([{ "--nav-at": from }, { "--nav-at": at }], { ...timing, easing: "cubic-bezier(0.65, 0, 0.35, 1)" }),
      bar.animate([{ "--nav-lift": 1, easing: "ease-in" }, { "--nav-lift": 0, easing: "ease-out" }, { "--nav-lift": 1 }], timing),
      // Abajo del todo el círculo cambia de icono.
      icon("raised", from)?.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, easing: "steps(2, jump-none)" }),
      icon("raised", at)?.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, easing: "steps(2, jump-none)" }),
      icon("resting", from)?.animate([{ opacity: 0 }, { opacity: 1 }], timing),
    ];
    return () => running.forEach((animation) => animation?.cancel());
  }, [look, at]);

  return (
    <Tag
      ref={ref}
      aria-label={label}
      data-look={look}
      data-none={at < 0 || undefined}
      className={className ? `${styles.bar} ${className}` : styles.bar}
      style={{ "--nav-at": Math.max(at, 0), "--nav-count": entries.length } as CSSProperties}
    >
      <span className={styles.frame} aria-hidden="true">
        <span className={styles.skin} />
      </span>
      <ul role="list" className={styles.list}>
        {entries.map((entry, index) => (
          <li key={entry.key} className={styles.item} style={{ "--slot": index } as CSSProperties}>
            {entry.href ? (
              <Link
                href={entry.href}
                className={styles.link}
                aria-label={look === "bottom" ? entry.label : undefined}
                aria-current={index === at ? "page" : undefined}
              >
                <span data-resting={index} className={styles.resting}>
                  <Icon name={entry.icon} />
                </span>
                {look === "side" ? entry.label : null}
              </Link>
            ) : (
              entry.content
            )}
          </li>
        ))}
      </ul>
      {at >= 0 ? (
        <span className={styles.raised} aria-hidden="true">
          {entries.map((entry, index) =>
            entry.href ? (
              <span key={entry.key} data-raised={index} data-on={index === at || undefined}>
                <Icon name={entry.icon} />
              </span>
            ) : null,
          )}
        </span>
      ) : null}
      {children}
    </Tag>
  );
}
