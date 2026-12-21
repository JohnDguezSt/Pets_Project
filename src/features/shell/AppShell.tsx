import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { ScreenMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { AccountBox, AccountBoxSkeleton } from "./Account";
import { Brand } from "./Brand";
import styles from "./AppShell.module.css";

type Section = "home" | "pets" | "agenda";

type AppShellProps = {
  /** Sección activa en la navegación. */
  current: Section;
  /** Barra inferior en móvil: solo en las pantallas principales (lista, perfil, inicio). */
  tabBar?: boolean;
  /** Sin márgenes en móvil: la pantalla ocupa todo (p. ej. «¡Listo!» en tinta). */
  bleed?: boolean;
  children: ReactNode;
};

const real: {
  section: Section;
  href: "/" | "/mis-mascotas" | "/agenda";
  icon: IconName;
  label: "home" | "myPets" | "agenda";
}[] = [
  { section: "home", href: "/", icon: "house", label: "home" },
  { section: "pets", href: "/mis-mascotas", icon: "pawPrint", label: "myPets" },
  { section: "agenda", href: "/agenda", icon: "calendar", label: "agenda" },
];

/**
 * Estructura de las pantallas con sesión: barra lateral de tinta en
 * escritorio y barra inferior en móvil. Lo que aún no existe (Comunidad,
 * Perfil, Configuración) se ve marcado «Pronto» y no es un
 * enlace: no lleva a ninguna parte (decisión del responsable, opción B).
 */
export function AppShell({ current, tabBar = false, bleed = false, children }: AppShellProps) {
  const t = getMessages().nav;
  return (
    <div className={styles.shell}>
      <nav className={`${styles.side} toneInk`} aria-label={t.label}>
        <Brand href="/" layout="stacked" className={styles.brand} />
        <ul role="list" className={styles.sideList}>
          {real.map((item) => (
            <li key={item.section}>
              <Link
                href={item.href}
                className={styles.sideLink}
                aria-current={item.section === current ? "page" : undefined}
              >
                <Icon name={item.icon} />
                {t[item.label]}
              </Link>
            </li>
          ))}
          {(
            [
              ["users", t.community],
              ["user", t.profile],
              ["settings", t.settings],
            ] as const
          ).map(([icon, label]) => (
            <li key={label} className={styles.sideSoon}>
              <Icon name={icon} />
              {label}
              <span className={styles.soonTag}>{t.soon}</span>
            </li>
          ))}
        </ul>
        <span className={styles.sideBlob} aria-hidden="true" />
        <Suspense fallback={<AccountBoxSkeleton />}>
          <AccountBox />
        </Suspense>
      </nav>

      <ScreenMotion>
        <main className={styles.main} data-tab-bar={tabBar || undefined} data-bleed={bleed || undefined}>
          {children}
        </main>
      </ScreenMotion>

      {tabBar ? (
        <nav className={styles.tabBar} aria-label={t.label}>
          <ul role="list" className={styles.tabList}>
            {real.map((item) => (
              <li key={item.section}>
                <Link
                  href={item.href}
                  className={styles.tab}
                  aria-current={item.section === current ? "page" : undefined}
                >
                  <Icon name={item.icon} />
                  {t[item.label]}
                </Link>
              </li>
            ))}
            {(
              [["user", t.profile]] as const
            ).map(([icon, label]) => (
              <li key={label} className={`${styles.tab} ${styles.tabSoon}`}>
                <Icon name={icon} />
                {label}
                <span className={styles.soonTag}>{t.soon}</span>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
