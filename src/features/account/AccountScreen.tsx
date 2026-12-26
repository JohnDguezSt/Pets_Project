import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Block, type BlockTone, Carved, CarvedBlob, Skeleton } from "@/design-system/patterns";
import { signOut } from "@/features/auth/actions";
import { FormButton } from "@/features/forms/FormShell";
import { FormLoading } from "@/features/forms/FormLoading";
import { Avatar } from "@/features/shell/Account";
import { AppShell } from "@/features/shell/AppShell";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { getCurrentUser } from "@/server/auth";
import styles from "./Account.module.css";

const sections = [
  { key: "profile", href: "/cuenta/perfil", icon: "user" },
  { key: "security", href: "/cuenta/seguridad", icon: "lock" },
  { key: "colors", href: "/cuenta/colores", icon: "palette" },
  { key: "notices", href: "/cuenta/avisos", icon: "bell" },
  { key: "data", href: "/cuenta/datos", icon: "shieldCheck" },
] as const satisfies readonly { key: string; href: string; icon: IconName }[];

export type AccountSection = (typeof sections)[number]["key"];

/**
 * Pantallas de Cuenta (maqueta aprobada el 26 dic 2026). En computadora, el
 * panel con quién eres, las secciones y «Cerrar sesión» a la izquierda; en
 * tableta, arriba. En celular, `/cuenta` es solo el panel y cada sección es
 * una pantalla con su banda y «Volver».
 */
export function AccountScreen({ section, menu = false, children }: { section: AccountSection; menu?: boolean; children: ReactNode }) {
  const t = getMessages().account;
  const { title, hint } = t.sections[section];
  const SectionTitle = menu ? "h2" : "h1";
  return (
    <AppShell current="account" tabBar>
      {menu ? <h1 className="visuallyHidden">{t.title}</h1> : null}
      <div className={styles.layout}>
        <StickyColumn className={menu ? styles.side : `${styles.side} ${styles.notOnPhone}`}>
          <div className={styles.panel}>
            <Suspense fallback={<WhoLoading />}>
              <Who />
            </Suspense>
            <AccountMenu current={section} menu={menu} />
            <form action={signOut} className={styles.signOut}>
              <FormButton look="outline" type="submit">
                <Icon name="logOut" />
                {t.signOut}
              </FormButton>
            </form>
          </div>
        </StickyColumn>
        <div className={menu ? `${styles.content} ${styles.notOnPhone}` : styles.content}>
          {menu ? null : (
            <Carved className={styles.band}>
              <CarvedBlob className={styles.art}>
                <Icon name={sections.find(({ key }) => key === section)!.icon} />
              </CarvedBlob>
              <Link href="/cuenta" className={styles.back} aria-label={t.back}>
                <Icon name="arrowLeft" />
              </Link>
              <h1 className={styles.bandTitle}>{title}</h1>
            </Carved>
          )}
          <div className={styles.head}>
            <SectionTitle className={styles.title}>{title}</SectionTitle>
            <p className={styles.headHint}>{hint}</p>
          </div>
          <Suspense fallback={<FormLoading />}>{children}</Suspense>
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
        {user.email ? <p>{user.email}</p> : null}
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

function AccountMenu({ current, menu }: { current: AccountSection; menu: boolean }) {
  const t = getMessages().account;
  return (
    <nav aria-label={t.menuLabel}>
      <ul role="list" className={styles.menu}>
        {sections.map(({ key, href, icon }) => (
          <li key={key}>
            {/* En /cuenta (el menú en celular) computadora y tableta muestran Perfil: se marca, pero no es «esta página». */}
            <Link href={href} className={styles.menuItem} aria-current={key === current ? (menu ? "true" : "page") : undefined}>
              <span className={styles.menuIcon} aria-hidden="true">
                <Icon name={icon} />
              </span>
              <span className={styles.menuText}>
                <b>{t.sections[key].title}</b>
                {t.sections[key].hint}
              </span>
              <Icon name="chevronRight" className={styles.chevron} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Bloque de color de una sección, con su icono y su título. */
export function AccountBlock({ tone, icon, title, children }: { tone: BlockTone; icon: IconName; title: string; children: ReactNode }) {
  return (
    <Block tone={tone}>
      <h2 className={styles.blockTitle} data-tone={tone}>
        <span className={styles.blockIcon} aria-hidden="true">
          <Icon name={icon} />
        </span>
        {title}
      </h2>
      {children}
    </Block>
  );
}

/** Algo que aún no existe se dice así, sin fingir un control. */
export function SoonTag() {
  return <span className={styles.soon}>{getMessages().nav.soon}</span>;
}

/** Renglones informativos: icono, qué es y su aclaración. */
export function InfoList({ rows }: { rows: readonly { icon: IconName; title: string; hint: string; soon?: boolean }[] }) {
  return (
    <ul role="list" className={styles.info}>
      {rows.map(({ icon, title, hint, soon }) => (
        <li key={title}>
          <span className={styles.infoIcon} aria-hidden="true">
            <Icon name={icon} />
          </span>
          <span className={styles.infoText}>
            <b>{title}</b>
            {hint}
          </span>
          {soon ? <SoonTag /> : null}
        </li>
      ))}
    </ul>
  );
}
