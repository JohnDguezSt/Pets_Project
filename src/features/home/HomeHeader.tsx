import { type ReactNode, Suspense } from "react";
import { AccountLink, AccountLinkSkeleton } from "@/features/shell/Account";
import styles from "./Home.module.css";

/** Saludo de Inicio. En celular y tableta lleva la cuenta; en computadora está en el menú. */
export function HomeHeader({ title }: { title: ReactNode }) {
  return (
    <header className={styles.header}>
      <h1 className={styles.greeting}>{title}</h1>
      <Suspense fallback={<AccountLinkSkeleton />}>
        <AccountLink />
      </Suspense>
    </header>
  );
}
