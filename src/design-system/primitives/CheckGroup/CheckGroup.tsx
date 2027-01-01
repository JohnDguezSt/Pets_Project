"use client";

import type { ReactNode } from "react";
import { Icon } from "../../icons";
import styles from "../RadioGroup/RadioGroup.module.css";

type CheckGroupProps<Value extends string> = {
  /** Prefijo para los ids internos. Debe ser único en la página. */
  id: string;
  name: string;
  /** Pregunta visible del grupo. */
  legend: ReactNode;
  hint?: ReactNode;
  options: readonly { value: Value; label: string }[];
  value: readonly Value[];
  onValueChange: (value: Value[]) => void;
  /** Opción que significa «ninguna»: marcada mientras no haya otra, y al tocarla quita las demás. No se envía. Sin ella, puede quedar vacío. */
  none?: string;
  /** `boxes`: cuadros iguales, dos por renglón. */
  appearance?: "chips" | "boxes";
};

/** Varias opciones a la vez, en píldora como los `chips` de RadioGroup. Son casillas nativas: ✓ marcada, + por marcar. */
export function CheckGroup<Value extends string>({ id, name, legend, hint, options, value, onValueChange, none, appearance = "chips" }: CheckGroupProps<Value>) {
  const hintId = hint ? `${id}-hint` : undefined;
  const box = (key: string, label: string, checked: boolean, onChange: () => void, submit?: { name: string; value: string }) => (
    <div key={key} className={styles.option}>
      <input id={`${id}-${key}`} type="checkbox" className={styles.radio} {...submit} checked={checked} onChange={onChange} />
      <label htmlFor={`${id}-${key}`} className={styles.label}>
        {appearance === "boxes" ? (
          <span className={styles.boxIcon}>
            <Icon name={submit ? "plus" : "circleHelp"} />
            <Icon name="check" />
          </span>
        ) : submit ? (
          <Icon name={checked ? "check" : "plus"} className={styles.optionIcon} />
        ) : null}
        {label}
      </label>
    </div>
  );
  return (
    <fieldset className={styles.group} aria-describedby={hintId}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.options} data-appearance={appearance}>
        {options.map((option) => {
          const checked = value.includes(option.value);
          return box(
            option.value,
            option.label,
            checked,
            () => onValueChange(checked ? value.filter((item) => item !== option.value) : [...value, option.value]),
            { name, value: option.value },
          );
        })}
        {none === undefined ? null : box("none", none, value.length === 0, () => onValueChange([]))}
      </div>
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
