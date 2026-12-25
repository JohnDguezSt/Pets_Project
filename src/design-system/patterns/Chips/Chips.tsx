"use client";

import { startTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import styles from "./Chips.module.css";

/** Fila de filtros en píldoras; se elige uno. En el teléfono se desliza si no caben. */
export function Chips<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Qué se filtra, para lectores de pantalla. */
  label: string;
  options: readonly { value: Value; label: string; icon?: IconName }[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.chips}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.chip}
          aria-pressed={value === option.value}
          onClick={() => startTransition(() => onChange(option.value))}
        >
          {option.icon ? <Icon name={option.icon} /> : null}
          {option.label}
        </button>
      ))}
    </div>
  );
}
