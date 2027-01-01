import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { ScreenMotion, SkyMotion } from "@/design-system/patterns";
import { AccountRegister, RegisterPlaceholder } from "@/features/register/QuickCard";
import { AccountColors } from "@/features/theme/AccountColors";
import { WindowPets } from "@/features/windows/WindowPets";
import { WalkAccount } from "@/features/walks/WalkAccount";
import { WalkCard } from "@/features/walks/WalkCard";
import { WalkWindow } from "@/features/walks/WalkWindow";
import { getMessages } from "@/i18n";
import { CommunityButton } from "./Community";
import { NavBar } from "./NavBar";
import { navLink, navText } from "./nav-classes";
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
  /** Fondo propio de la pantalla, de orilla a orilla y detrás de todo (el cielo de Inicio). */
  backdrop?: ReactNode;
  /** Debajo del menú en computadora, solo si la ventana es alta y cabe completo. */
  sideNote?: ReactNode;
  children: ReactNode;
};

/**
 * Estructura de las pantallas con sesión (maqueta limpia, 28 dic 2026): menú
 * vertical con «Registrar» en computadora y flotante con «+» en celular y
 * tableta. Comunidad está siempre a la vista con su etiqueta «Pronto» y, al
 * tocarla, explica qué habrá; los avisos aún no existen y no llevan a nada.
 * Sus piezas van sueltas dentro de `AppFrame`, para que la pantalla se anime al entrar y salir.
 */
export function AppShell({ current, tabBar = false, form = false, bleed = false, calm = false, backdrop, sideNote, children }: AppShellProps) {
  const t = getMessages().nav;
  const home = { key: "home", href: "/", icon: "house", label: t.home } as const;
  const pets = { key: "pets", href: "/mis-mascotas", icon: "pawPrint", label: t.myPets } as const;
  const agenda = { key: "agenda", href: "/agenda", icon: "calendar", label: t.agenda } as const;
  const account = { key: "account", href: "/cuenta", icon: "user", label: t.account } as const;
  const soon = <span className={styles.soon}>{t.soon}</span>;

  return (
    <>
      {backdrop ? <SkyMotion>{backdrop}</SkyMotion> : null}

      <div className={styles.side} data-menu-column="">
        <nav className={styles.sideMenu} aria-label={t.label}>
          <Link href="/" className={styles.logo} aria-label={getMessages().app.brand}>
            <Icon name="pawPrintFill" />
          </Link>
          <NavBar
            look="side"
            current={current}
            entries={[
              home,
              pets,
              {
                key: "community",
                icon: "users",
                label: t.community,
                content: (
                  <CommunityButton className={navLink}>
                    <Icon name="users" />
                    {t.community}
                    {soon}
                  </CommunityButton>
                ),
              },
              agenda,
              {
                key: "notices",
                icon: "bell",
                label: t.notices,
                content: (
                  <span className={navText}>
                    <Icon name="bell" />
                    {t.notices}
                    {soon}
                  </span>
                ),
              },
              account,
            ]}
          >
            <Suspense fallback={<RegisterPlaceholder look="side" />}>
              {/* Junto con lo que ya se espera: si apareciera antes por su cuenta, React retrasaría 300 ms lo demás. */}
              <AccountColors />
              <WindowPets />
              <WalkAccount />
              <AccountRegister look="side" />
            </Suspense>
          </NavBar>
        </nav>
        <WalkCard look="side" />
        {sideNote ? <div className={styles.sideNote}>{sideNote}</div> : null}
      </div>

      <ScreenMotion calm={calm}>
        <main className={styles.main} data-tab-bar={tabBar || form || undefined} data-bleed={bleed || undefined}>
          {children}
        </main>
      </ScreenMotion>

      {tabBar ? <WalkCard look="bottom" /> : null}
      <WalkWindow />

      {tabBar ? (
        <NavBar
          look="bottom"
          label={t.label}
          current={current}
          entries={[
            home,
            pets,
            {
              key: "register",
              icon: "plus",
              label: t.register,
              content: (
                <Suspense fallback={<RegisterPlaceholder look="bottom" />}>
                  <AccountRegister look="bottom" />
                </Suspense>
              ),
            },
            {
              key: "community",
              icon: "users",
              label: t.community,
              content: (
                <CommunityButton className={navLink} label={`${t.community}, ${t.soon.toLowerCase()}`}>
                  <span className={styles.tabSoon}>
                    <Icon name="users" />
                    {t.soon}
                  </span>
                </CommunityButton>
              ),
            },
            agenda,
          ]}
        />
      ) : null}
    </>
  );
}
