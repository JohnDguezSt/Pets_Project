"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./AccountFrame.module.css";
import { sections } from "./sections";

/**
 * Las secciones de Cuenta en tableta y computadora: pestañas como las del
 * perfil de la mascota. El tono con su pico se desliza a la elegida.
 */
export function AccountTabs() {
  const t = getMessages().account;
  const path = usePathname();
  // En /cuenta también se ve Perfil: se marca, pero no es «esta página».
  const at = Math.max(0, sections.findIndex(({ href }) => href === path));
  return (
    <nav aria-label={t.menuLabel} className={styles.tabs} style={{ "--count": sections.length, "--at": at } as CSSProperties}>
      <span className={styles.marker} aria-hidden="true" />
      <ul role="list" className={styles.tabList}>
        {sections.map(({ key, href, icon }, index) => (
          <li key={key}>
            <Link href={href} className={styles.tab} aria-current={index === at ? (href === path ? "page" : "true") : undefined}>
              <Icon name={icon} />
              {t.sections[key].title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
