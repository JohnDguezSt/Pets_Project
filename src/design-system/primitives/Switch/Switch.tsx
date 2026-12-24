"use client";

import { type ReactNode, useId } from "react";
import styles from "./Switch.module.css";

type SwitchProps = {
  label: ReactNode;
  /** Aclaración breve debajo de la etiqueta. */
  hint?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /** El cambio se está guardando. */
  busy?: boolean;
};

/**
 * Interruptor para algo que se enciende o apaga al momento, sin «Guardar»
 * (si hay que guardar, usa Checkbox). Toda la fila se puede tocar.
 */
export function Switch({ label, hint, checked, onCheckedChange, disabled, busy = false }: SwitchProps) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={hint ? `${id}-hint` : undefined}
      aria-busy={busy}
      disabled={disabled}
      className={styles.row}
      onClick={() => onCheckedChange(!checked)}
    >
      <span className={styles.text}>
        <span id={`${id}-label`}>{label}</span>
        {hint ? (
          <span id={`${id}-hint`} className={styles.hint}>
            {hint}
          </span>
        ) : null}
      </span>
      <span className={styles.track} aria-hidden="true" />
    </button>
  );
}
