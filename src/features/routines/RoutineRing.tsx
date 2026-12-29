import { type CSSProperties, type ReactNode, useId } from "react";
import { Icon } from "@/design-system/icons";
import styles from "./Routines.module.css";

/**
 * Un dibujo en su círculo (maqueta aprobada el 28 dic 2026). El anillo dice
 * cuánto falta para la siguiente y se cierra al hacerla; no cuenta días seguidos.
 */
export function RoutineRing({ progress = 0, done = false, children }: { progress?: number; done?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <span className={styles.ring} data-done={done || undefined} style={{ "--left": 1 - (done ? 1 : progress) } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 116 116" className={styles.track} focusable="false">
        <circle cx="58" cy="58" r="56" />
        <circle cx="58" cy="58" r="56" pathLength="1" data-empty={!done && progress === 0 ? "" : undefined} />
      </svg>
      <span className={styles.disc}>
        <svg viewBox="0 0 100 44" className={styles.mound} focusable="false">
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop className={styles.moundTop} />
            <stop offset="1" className={styles.moundLow} />
          </linearGradient>
          <path d="M0 16C24 2 42 8 58 14S88 18 100 8V44H0Z" fill={`url(#${id})`} />
        </svg>
        <span className={styles.drawing}>{children}</span>
      </span>
      <span className={styles.tick}>
        <Icon name="check" />
      </span>
    </span>
  );
}
