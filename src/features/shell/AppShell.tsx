import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Carved, ScreenMotion } from "@/design-system/patterns";
import { AccountFab, FabPlaceholder } from "@/features/register/QuickCard";
import { AccountColors } from "@/features/theme/AccountColors";
import { getMessages } from "@/i18n";
import { AccountBox, AccountBoxSkeleton } from "./Account";
import { CommunityButton } from "./Community";
import styles from "./AppShell.module.css";

type Section = "home" | "pets" | "agenda" | "account";

type AppShellProps = {
  /** Sección activa en la navegación. */
  current: Section;
  /** Menú flotante en celular y tableta: solo en las pantallas principales (lista, perfil, inicio). */
  tabBar?: boolean;
  /** Formularios: en celular y tableta su barra de acciones ocupa el lugar del menú. */
  form?: boolean;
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
  /** El mismo icono relleno, para la sección activa. */
  activeIcon: IconName;
  label: "home" | "myPets" | "agenda" | "account";
};

const home: NavItem = { section: "home", href: "/", icon: "house", activeIcon: "houseFill", label: "home" };
const pets: NavItem = { section: "pets", href: "/mis-mascotas", icon: "pawPrint", activeIcon: "pawPrintFill", label: "myPets" };
const agenda: NavItem = { section: "agenda", href: "/agenda", icon: "calendar", activeIcon: "calendarFill", label: "agenda" };
const account: NavItem = { section: "account", href: "/cuenta", icon: "user", activeIcon: "user", label: "account" };

/**
 * Estructura de las pantallas con sesión (maqueta aprobada el 25 dic 2026):
 * barra lateral en computadora y menú flotante con el botón «+» en celular y
 * tableta. Comunidad está siempre a la vista con su etiqueta «Pronto» y, al
 * tocarla, explica qué habrá; los avisos aún no existen y no llevan a nada.
 */
export function AppShell({ current, tabBar = false, form = false, bleed = false, calm = false, children }: AppShellProps) {
  const t = getMessages().nav;
  const icon = (item: NavItem) => <Icon name={item.section === current ? item.activeIcon : item.icon} />;
  const sideItem = (item: NavItem) => (
    <li key={item.section}>
      <Link href={item.href} className={styles.sideLink} aria-current={item.section === current ? "page" : undefined}>
        {icon(item)}
        {t[item.label]}
      </Link>
    </li>
  );
  const tab = (item: NavItem) => (
    <li key={item.section}>
      <Link href={item.href} className={styles.tab} aria-label={t[item.label]} aria-current={item.section === current ? "page" : undefined}>
        {icon(item)}
        <span className={styles.tabText}>{t[item.label]}</span>
      </Link>
    </li>
  );
  const soon = <span className={styles.soon}>{t.soon}</span>;

  return (
    <div className={styles.shell}>
      <Suspense>
        <AccountColors />
      </Suspense>

      <nav className={styles.side} aria-label={t.label}>
        <Link href="/" className={styles.logo} aria-label={getMessages().app.brand}>
          <Icon name="pawPrintFill" />
        </Link>
        <div className={styles.rail}>
          <ul role="list" className={styles.sideList}>
            {sideItem(home)}
            {sideItem(pets)}
            <li>
              <CommunityButton className={styles.sideLink}>
                <Icon name="users" />
                {t.community}
                {soon}
              </CommunityButton>
            </li>
            {sideItem(agenda)}
            <li className={styles.sideSoon}>
              <span className={styles.sideLink}>
                <Icon name="bell" />
                {t.notices}
                {soon}
              </span>
            </li>
            {sideItem(account)}
          </ul>
          <svg className={styles.hills} viewBox="0 0 228 190" preserveAspectRatio="none" aria-hidden="true">
            <path d="M110 190V70C150 20 200 10 228 14V190Z" data-hill="panel" />
            <path d="M0 190V52C60 30 130 50 165 100V190Z" data-hill="accent" />
            <path d="M0 190V96C70 58 160 60 228 100V190Z" data-hill="menu" />
          </svg>
          <Suspense fallback={<AccountBoxSkeleton />}>
            <AccountBox />
          </Suspense>
        </div>
      </nav>

      <ScreenMotion calm={calm}>
        <main className={styles.main} data-tab-bar={tabBar || form || undefined} data-bleed={bleed || undefined}>
          {children}
        </main>
      </ScreenMotion>

      {tabBar ? (
        <Carved as="nav" className={styles.tabBar} aria-label={t.label}>
          <ul role="list" className={styles.tabList}>
            {tab(home)}
            {tab(pets)}
            <li>
              <CommunityButton className={styles.tab} label={`${t.community}, ${t.soon.toLowerCase()}`}>
                <Icon name="users" />
                <span className={styles.tabSoon}>{t.soon}</span>
              </CommunityButton>
            </li>
            {tab(agenda)}
          </ul>
          <Suspense fallback={<FabPlaceholder />}>
            <AccountFab />
          </Suspense>
        </Carved>
      ) : null}
    </div>
  );
}
