import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { getMyAccount, partyPhotoUrl } from "@/server/account";
import { getCurrentUser } from "@/server/auth";
import styles from "./Account.module.css";

/** Foto de la persona o, si no tiene, la inicial de su nombre o de su correo. Decorativa: el nombre va al lado. */
export function Avatar({
  name,
  email,
  photoPath,
  className,
}: {
  name: string | null | undefined;
  email: string | null;
  photoPath: string | null | undefined;
  className?: string;
}) {
  const cls = className ? `${styles.avatar} ${className}` : styles.avatar;
  if (photoPath) {
    // Foto privada con dirección propia: no pasa por la optimización de Next.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={partyPhotoUrl(photoPath, "miniatura")} alt="" className={cls} />;
  }
  return (
    <span className={cls} aria-hidden="true">
      {((name || email)?.trim()[0] ?? "·").toLocaleUpperCase("es-MX")}
    </span>
  );
}

/** Quién tiene la sesión, al pie de la barra lateral (escritorio). Lee la sesión: va en <Suspense>. */
export async function AccountBox() {
  const user = await getCurrentUser();
  if (!user) return null;
  const account = await getMyAccount(user.id);
  return (
    <div className={styles.box}>
      <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} />
      <div className={styles.boxText}>
        <span className={styles.name}>{account?.display_name || user.email}</span>
        <span className={styles.email}>{getMessages().nav.accountMenu}</span>
      </div>
    </div>
  );
}

/** Avatar que lleva a «Cuenta» en celular y tableta, donde no cabe en el menú. */
export async function AccountLink() {
  const user = await getCurrentUser();
  if (!user) return null;
  const account = await getMyAccount(user.id);
  return (
    <Link href="/cuenta" className={styles.accountLink} aria-label={getMessages().nav.account}>
      <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} />
    </Link>
  );
}

/** Mismo lugar mientras se verifica la sesión. */
export function AccountLinkSkeleton() {
  return (
    <span className={styles.accountLink} aria-hidden="true">
      <Skeleton shape="circle" className={styles.avatar} />
    </span>
  );
}

/**
 * Avatar con menú en la cabecera (escritorio): muestra el correo y «Cuenta».
 * Usa <details>, que funciona sin JavaScript y con teclado.
 */
export async function AccountMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  const account = await getMyAccount(user.id);
  const t = getMessages().nav;
  return (
    <details className={styles.menu}>
      <summary className={styles.summary} aria-label={t.accountMenu}>
        <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} />
        <Icon name="chevronDown" />
      </summary>
      <div className={styles.panel}>
        {account?.display_name ? <p className={styles.name}>{account.display_name}</p> : null}
        {user.email ? <p className={styles.panelEmail}>{user.email}</p> : null}
        <Link href="/cuenta" className={styles.link}>
          <Icon name="user" />
          {t.account}
        </Link>
      </div>
    </details>
  );
}

/** La cuenta de la barra lateral mientras se verifica la sesión (maqueta, sección 12). */
export function AccountBoxSkeleton() {
  return (
    <div className={styles.box} aria-hidden="true">
      <Skeleton shape="circle" className={styles.avatar} />
      <span className={styles.skeletonLines}>
        <Skeleton shape="line" width="85%" />
        <Skeleton shape="line" width="40%" />
      </span>
    </div>
  );
}

/** El botón de cuenta de la cabecera (escritorio) mientras se verifica la sesión. */
export function AccountMenuSkeleton() {
  return (
    <span className={styles.menu} aria-hidden="true">
      <Skeleton shape="pill" className={styles.skeletonMenu} />
    </span>
  );
}
