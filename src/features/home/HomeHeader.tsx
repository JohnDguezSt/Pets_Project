import { type ReactNode, Suspense } from "react";
import { AccountLink, AccountLinkSkeleton } from "@/features/shell/Account";
import { Greeting } from "./Greeting";
import styles from "./Home.module.css";

/** Saludo de Inicio. En celular y tableta lleva la cuenta; en computadora está en el menú. */
export function HomeHeader({ title }: { title: ReactNode }) {
  return (
    <header className={styles.header}>
      <Greeting>{title}</Greeting>
      <Suspense fallback={<AccountLinkSkeleton />}>
        <AccountLink />
      </Suspense>
    </header>
  );
}
