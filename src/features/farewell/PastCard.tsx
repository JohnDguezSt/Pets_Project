import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import styles from "./Farewell.module.css";

/** Tarjeta con un corazón que lleva a su recuerdo: el aniversario en Inicio. */
export function HeartCard({ href, title, text, className }: { href: string; title: ReactNode; text: string; className?: string }) {
  return (
    <Link href={href} className={className ? `${styles.past} ${className}` : styles.past}>
      <span className={styles.pastIcon} aria-hidden="true">
        <Icon name="heart" />
      </span>
      <span className={styles.pastText}>
        <span className={styles.pastName}>{title}</span>
        <span className={styles.pastDetail}>{text}</span>
      </span>
      <Icon name="chevronRight" />
    </Link>
  );
}
