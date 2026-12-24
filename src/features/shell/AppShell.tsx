import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { ScreenMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { AccountBox, AccountBoxSkeleton } from "./Account";
import { Brand } from "./Brand";
import styles from "./AppShell.module.css";

type Section = "home" | "pets" | "agenda" | "account";

type AppShellProps = {
  /** Sección activa en la navegación. */
  current: Section;
  /** Barra inferior en móvil: solo en las pantallas principales (lista, perfil, inicio). */
  tabBar?: boolean;
  /** Sin márgenes en móvil: la pantalla ocupa todo (p. ej. «¡Listo!» en tinta). */
  bleed?: boolean;
  /** Pantallas de despedida y recuerdo: entran solo con un fundido. */
  calm?: boolean;
  children: ReactNode;
};

type NavItem = {
  section: Section;
  href: "/" | "/mis-mascotas" | "/agenda" | "/cuenta";
  icon: IconName;
  label: "home" | "myPets" | "agenda" | "account";
};

const main: NavItem[] = [
  { section: "home", href: "/", icon: "house", label: "home" },
  { section: "pets", href: "/mis-mascotas", icon: "pawPrint", label: "myPets" },
  { section: "agenda", href: "/agenda", icon: "calendar", label: "agenda" },
];
const account: NavItem = { section: "account", href: "/cuenta", icon: "user", label: "account" };

/**
 * Estructura de las pantallas con sesión: barra lateral de tinta en
 * escritorio y barra inferior en móvil. Lo que aún no existe (Comunidad)
 * se ve marcado «Pronto» y no es un enlace: no lleva a ninguna parte (decisión del responsable, opción B).
 */
export function AppShell({ current, tabBar = false, bleed = false, calm = false, children }: AppShellProps) {
  const t = getMessages().nav;
  const sideItem = (item: NavItem) => (
    <li key={item.section}>
      <Link href={item.href} className={styles.sideLink} aria-current={item.section === current ? "page" : undefined}>
        <Icon name={item.icon} />
        {t[item.label]}
      </Link>
    </li>
  );
  return (
    <div className={styles.shell}>
      <nav className={`${styles.side} toneInk`} aria-label={t.label}>
        <Brand href="/" layout="stacked" className={styles.brand} />
        <ul role="list" className={styles.sideList}>
          {main.map(sideItem)}
          <li className={styles.sideSoon}>
            <Icon name="users" />
            {t.community}
            <span className={styles.soonTag}>{t.soon}</span>
          </li>
          {sideItem(account)}
        </ul>
        <span className={styles.sideBlob} aria-hidden="true" />
        <Suspense fallback={<AccountBoxSkeleton />}>
          <AccountBox />
        </Suspense>
      </nav>

      <ScreenMotion calm={calm}>
        <main className={styles.main} data-tab-bar={tabBar || undefined} data-bleed={bleed || undefined}>
          {children}
        </main>
      </ScreenMotion>

      {tabBar ? (
        <nav className={styles.tabBar} aria-label={t.label}>
          <ul role="list" className={styles.tabList}>
            {[...main, account].map((item) => (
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
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
