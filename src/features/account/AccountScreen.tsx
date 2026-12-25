import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { signOut } from "@/features/auth/actions";
import { FormLoading } from "@/features/forms/FormLoading";
import { Avatar } from "@/features/shell/Account";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { getCurrentUser } from "@/server/auth";
import styles from "./Account.module.css";

export type AccountSection = "profile" | "security" | "colors" | "notices" | "data";
type Tone = "violet" | "teal" | "amber";

const sections: { key: AccountSection; href: "/cuenta/perfil" | "/cuenta/seguridad" | "/cuenta/colores" | "/cuenta/avisos" | "/cuenta/datos"; icon: IconName; tone: Tone }[] = [
  { key: "profile", href: "/cuenta/perfil", icon: "user", tone: "violet" },
  { key: "security", href: "/cuenta/seguridad", icon: "lock", tone: "teal" },
  { key: "colors", href: "/cuenta/colores", icon: "palette", tone: "violet" },
  { key: "notices", href: "/cuenta/avisos", icon: "bell", tone: "amber" },
  { key: "data", href: "/cuenta/datos", icon: "shieldCheck", tone: "violet" },
];

/**
 * Pantallas de Cuenta (maqueta del hito 5). En escritorio, las secciones a la
 * izquierda y el contenido a la derecha; en móvil, `/cuenta` es el menú y cada
 * sección es una pantalla con «Volver». «Cerrar sesión» solo está en Perfil.
 */
export function AccountScreen({
  section,
  menu = false,
  inner,
  children,
}: {
  section: AccountSection;
  menu?: boolean;
  /** Pantalla dentro de una sección: su título y a dónde vuelve. */
  inner?: { title: string; back: { href: string; label: string } };
  children: ReactNode;
}) {
  const t = getMessages().account;
  return (
    <AppShell current="account" tabBar>
      {menu ? (
        <h1 className={styles.title}>{t.title}</h1>
      ) : inner ? (
        <ScreenBar back={inner.back}>{inner.title}</ScreenBar>
      ) : (
        <>
          <h1 className={`${styles.title} ${styles.desktopOnly}`}>{t.title}</h1>
          <div className={styles.mobileOnly}>
            <ScreenBar back={{ href: "/cuenta", label: t.back }}>{t.sections[section].title}</ScreenBar>
          </div>
        </>
      )}
      <div className={styles.layout}>
        <div className={menu ? styles.aside : `${styles.aside} ${styles.desktopOnly}`}>
          <Suspense fallback={<WhoLoading />}>
            <Who />
          </Suspense>
          <AccountMenu current={section} menu={menu} inner={inner !== undefined} />
        </div>
        <div className={menu ? `${styles.content} ${styles.desktopOnly}` : styles.content}>
          <Suspense fallback={<FormLoading />}>{children}</Suspense>
          {section === "profile" ? (
            <form action={signOut}>
              <Button type="submit" variant="secondary" block="mobile">
                <Icon name="logOut" />
                {t.signOut}
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}

async function Who() {
  const user = await getCurrentUser();
  if (!user) return null;
  const account = await getMyAccount(user.id);
  return (
    <div className={styles.who}>
      <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} className={styles.avatar} />
      <div className={styles.whoText}>
        <h2 className={styles.whoName}>{account?.display_name ?? getMessages().account.noName}</h2>
        {user.email ? <p className={styles.muted}>{user.email}</p> : null}
      </div>
    </div>
  );
}

function WhoLoading() {
  return (
    <div className={styles.who} aria-hidden="true">
      <Skeleton shape="circle" className={styles.avatar} />
      <div className={styles.whoLines}>
        <Skeleton shape="line" width="50%" />
        <Skeleton shape="line" width="80%" />
      </div>
    </div>
  );
}

function AccountMenu({ current, menu, inner }: { current: AccountSection; menu: boolean; inner: boolean }) {
  const t = getMessages().account;
  return (
    <nav aria-label={t.menuLabel}>
      <ul role="list" className={styles.menu}>
        {sections.map(({ key, href, icon, tone }) => (
          <li key={key}>
            {/* En /cuenta (el menú en móvil) escritorio muestra Perfil: se marca, pero no es «esta página». */}
            <Link href={href} className={styles.menuItem} aria-current={key === current ? (menu || inner ? "true" : "page") : undefined}>
              <RowText icon={icon} tone={tone} title={t.sections[key].title} hint={t.sections[key].hint} />
              <Icon name="chevronRight" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function RowText({ icon, tone, title, hint }: { icon: IconName; tone: Tone; title: string; hint: string }) {
  return (
    <>
      <span className={styles.dot} data-tone={tone} aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className={styles.rowText}>
        {title}
        <span className={styles.rowHint}>{hint}</span>
      </span>
    </>
  );
}

/** Renglón informativo; con `soon`, algo que aún no existe y se dice así (sin fingir un control). */
export function InfoRow({ soon = false, ...text }: { icon: IconName; tone: Tone; title: string; hint: string; soon?: boolean }) {
  return (
    <div className={styles.row}>
      <RowText {...text} />
      {soon ? <span className={styles.soon}>{getMessages().nav.soon}</span> : null}
    </div>
  );
}

export function AccountCard({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.card}>
      {title ? <h2 className={styles.cardTitle}>{title}</h2> : null}
      {children}
    </section>
  );
}
