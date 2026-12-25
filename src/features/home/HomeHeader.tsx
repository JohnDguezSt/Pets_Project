import { type ReactNode, Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { AccountLink, AccountLinkSkeleton } from "@/features/shell/Account";
import { getMessages } from "@/i18n";
import styles from "./HomeHeader.module.css";

/**
 * Saludo de Inicio. En celular y tableta lleva arriba los avisos (aún no
 * existen: «Pronto») y la cuenta; en computadora están en la barra lateral.
 * `children` es lo que va debajo: la frase o los cumpleaños de hoy.
 */
export function HomeHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  const t = getMessages();
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.text}>{children}</div>
      <div className={styles.corner}>
        <span className={styles.tag}>{t.nav.soon}</span>
        <span role="img" aria-label={t.nav.notices}>
          <Icon name="bell" />
        </span>
        <Suspense fallback={<AccountLinkSkeleton />}>
          <AccountLink />
        </Suspense>
      </div>
    </header>
  );
}
