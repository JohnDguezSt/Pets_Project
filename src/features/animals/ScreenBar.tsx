import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import styles from "./ScreenBar.module.css";

/** Barra de pantalla secundaria: botón redondo para volver y título. */
export function ScreenBar({ back, children }: { back?: { href: string; label: string }; children: ReactNode }) {
  return (
    <div className={styles.bar}>
      {back ? (
        <Link href={back.href} className={styles.round} aria-label={back.label}>
          <Icon name="arrowLeft" />
        </Link>
      ) : null}
      <h1 className={styles.title}>{children}</h1>
    </div>
  );
}
