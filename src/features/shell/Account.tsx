import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { signOut } from "@/features/auth/actions";
import { getMessages } from "@/i18n";
import { getCurrentUser } from "@/server/auth";
import styles from "./Account.module.css";

/** Inicial para el avatar: no hay fotos de persona, se usa la primera letra del correo. */
function initialOf(email: string | null): string {
  return (email?.trim()[0] ?? "·").toLocaleUpperCase("es-MX");
}

/** Cuenta y «Salir» al pie de la barra lateral (escritorio). Lee la sesión: va en <Suspense>. */
export async function AccountBox() {
  const user = await getCurrentUser();
  if (!user) return null;
  const t = getMessages().nav;
  return (
    <div className={styles.box}>
      <span className={styles.avatar} aria-hidden="true">
        {initialOf(user.email)}
      </span>
      <div className={styles.boxText}>
        {user.email ? <span className={styles.email}>{user.email}</span> : null}
        <form action={signOut}>
          <button type="submit" className={styles.signOut}>
            <Icon name="logOut" />
            {t.signOut}
          </button>
        </form>
      </div>
    </div>
  );
}

/**
 * Avatar con menú en la cabecera (escritorio): muestra el correo y «Salir».
 * Usa <details>, que funciona sin JavaScript y con teclado.
 */
export async function AccountMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  const t = getMessages().nav;
  return (
    <details className={styles.menu}>
      <summary className={styles.summary} aria-label={t.account}>
        <span className={styles.avatar} aria-hidden="true">
          {initialOf(user.email)}
        </span>
        <Icon name="chevronDown" />
      </summary>
      <div className={styles.panel}>
        {user.email ? <p className={styles.panelEmail}>{user.email}</p> : null}
        <form action={signOut}>
          <button type="submit" className={styles.signOut}>
            <Icon name="logOut" />
            {t.signOut}
          </button>
        </form>
      </div>
    </details>
  );
}

/** «Salir» como botón redondo en la cabecera móvil (en escritorio está en la barra lateral). */
export function SignOutButton() {
  const t = getMessages().nav;
  return (
    <form action={signOut} className={styles.mobileOnly}>
      <button type="submit" className={styles.round} aria-label={t.signOut}>
        <Icon name="logOut" />
      </button>
    </form>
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
