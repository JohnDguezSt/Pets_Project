"use client";

import Link from "next/link";
import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import styles from "./Account.module.css";

export type AccountEntry = {
  key: string;
  href: "/cuenta/perfil" | "/cuenta/seguridad" | "/cuenta/colores" | "/cuenta/avisos" | "/cuenta/datos";
  icon: IconName;
  title: string;
  hint: string;
};

/** Dónde quedó el tono de la elegida: cada sección es otra pantalla y dibuja su propio menú. */
let last = -1;

const place = (index: number) => `calc(${index} * (100% + var(--menu-gap)))`;

/**
 * Las secciones de Cuenta (maqueta limpia, 28 dic 2026): en celular, renglones
 * que llevan a cada una; en tableta, tarjetas con icono de línea y el tono suave
 * con su pico, que se desliza a la elegida, como en el perfil de la mascota; en
 * computadora, solo sus nombres.
 */
export function AccountMenu({ label, entries, current, page }: { label: string; entries: readonly AccountEntry[]; current: string; page: boolean }) {
  const marker = useRef<HTMLSpanElement>(null);
  const at = entries.findIndex(({ key }) => key === current);

  useLayoutEffect(() => {
    const from = last;
    last = at;
    const mark = marker.current;
    if (!mark?.offsetWidth || from < 0 || from === at || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const slide = mark.animate([{ translate: place(from) }, { translate: place(at) }], { duration: 250, easing: "ease-out" });
    return () => slide.cancel();
  }, [at]);

  return (
    <nav aria-label={label} className={styles.sections} style={{ "--count": entries.length } as CSSProperties}>
      <ul role="list" className={styles.menu}>
        {entries.map(({ key, href, icon, title, hint }) => (
          <li key={key}>
            {/* En /cuenta (el menú en celular) computadora y tableta muestran Perfil: se marca, pero no es «esta página». */}
            <Link href={href} className={styles.menuItem} aria-current={key === current ? (page ? "page" : "true") : undefined}>
              <span className={styles.menuIcon} aria-hidden="true">
                <Icon name={icon} />
              </span>
              <span className={styles.menuText}>
                <b>{title}</b>
                <span className={styles.menuHint}>{hint}</span>
              </span>
              <Icon name="chevronRight" className={styles.chevron} />
            </Link>
          </li>
        ))}
      </ul>
      <span ref={marker} className={styles.marker} style={{ translate: place(at) }} aria-hidden="true" />
    </nav>
  );
}
