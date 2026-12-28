import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Block, type BlockTone, Skeleton } from "@/design-system/patterns";
import { signOut } from "@/features/auth/actions";
import { FormButton } from "@/features/forms/FormShell";
import { FormLoading } from "@/features/forms/FormLoading";
import { Avatar } from "@/features/shell/Account";
import { AppShell } from "@/features/shell/AppShell";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { getCurrentUser } from "@/server/auth";
import { AccountMenu } from "./AccountMenu";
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
 * Pantallas de Cuenta. En computadora, sus secciones y «Cerrar sesión» a la
 * izquierda; en tableta, tarjetas arriba y «Cerrar sesión» al final (maqueta
 * limpia, 28 dic 2026). En celular, `/cuenta` es el panel con quién eres y cada
 * sección es una pantalla con «Volver» junto a su título. `backdrop` va detrás
 * del contenido (la colina de Colores).
 */
export function AccountScreen({
  section,
  menu = false,
  plain = false,
  backdrop,
  children,
}: {
  section: AccountSection;
  menu?: boolean;
  /** Sin la aclaración debajo del título. */
  plain?: boolean;
  backdrop?: ReactNode;
  children: ReactNode;
}) {
  const t = getMessages().account;
  const { title, hint } = t.sections[section];
  const SectionTitle = menu ? "h2" : "h1";
  return (
    <AppShell current="account" tabBar>
      {menu ? <h1 className="visuallyHidden">{t.title}</h1> : null}
      <div className={styles.layout}>
        {backdrop}
        <StickyColumn className={menu ? styles.side : `${styles.side} ${styles.notOnPhone}`}>
          <div className={styles.panel}>
            <Suspense fallback={<WhoLoading />}>
              <Who />
            </Suspense>
            <p className={styles.sideTitle} aria-hidden="true">
              {t.title}
            </p>
            <AccountMenu
              label={t.menuLabel}
              entries={sections.map((entry) => ({ ...entry, ...t.sections[entry.key] }))}
              current={section}
              page={!menu}
            />
            <SignOut look="button" className={styles.signOut} />
            <SignOut look="text" className={styles.signOutSide} />
          </div>
        </StickyColumn>
        <div className={menu ? `${styles.content} ${styles.notOnPhone}` : styles.content}>
          <div className={styles.head}>
            {menu ? null : (
              <Link href="/cuenta" className={styles.back} aria-label={t.back}>
                <Icon name="arrowLeft" />
              </Link>
            )}
            <SectionTitle className={styles.title}>{title}</SectionTitle>
            {plain ? null : <p className={styles.headHint}>{hint}</p>}
          </div>
          <Suspense fallback={<FormLoading />}>{children}</Suspense>
          <SignOut look="text" className={styles.signOutLast} />
        </div>
      </div>
    </AppShell>
  );
}

/** Una por tamaño, y solo una a la vista: en el panel (celular), bajo las secciones (computadora) o al final (tableta). */
function SignOut({ look, className }: { look: "button" | "text"; className: string | undefined }) {
  const label = getMessages().account.signOut;
  return (
    <form action={signOut} className={className}>
      {look === "text" ? (
        <button type="submit" className={styles.textButton}>
          {label}
        </button>
      ) : (
        <FormButton look="outline" type="submit">
          <Icon name="logOut" />
          {label}
        </FormButton>
      )}
    </form>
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
