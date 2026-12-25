import { type ReactNode, Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { AccountLink, AccountLinkSkeleton, AccountMenu, AccountMenuSkeleton } from "./Account";
import styles from "./ShellHeader.module.css";

/**
 * Cabecera de las pantallas principales: título grande, buscador marcado
 * «Futuro» y avatar con menú en escritorio.
 */
export function ShellHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Botón redondo a la derecha del título. */
  action?: ReactNode;
}) {
  const t = getMessages();
  return (
    <header className={styles.header}>
      <div className={styles.titles}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      {/* No es un campo: la búsqueda aún no existe y no se finge (opción B). */}
      <div className={styles.search}>
        <Icon name="search" />
        <span>{t.nav.search}</span>
        <span className={styles.future}>{t.home.future}</span>
      </div>
      {action}
      <Suspense fallback={<AccountLinkSkeleton />}>
        <AccountLink />
      </Suspense>
      <Suspense fallback={<AccountMenuSkeleton />}>
        <AccountMenu />
      </Suspense>
    </header>
  );
}
