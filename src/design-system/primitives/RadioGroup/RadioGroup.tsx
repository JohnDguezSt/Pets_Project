import type { ReactNode } from "react";
import { Icon, type IconName } from "../../icons";
import styles from "./RadioGroup.module.css";

export type RadioOption = {
  value: string;
  label: ReactNode;
  /** Aclaración breve debajo de la opción. */
  hint?: ReactNode;
  /** Icono decorativo delante del texto (solo en `chips`). */
  icon?: IconName;
  /** Icono que solo se ve en los cuadros de `tiles`; sin él se usa `icon`. */
  tileIcon?: IconName;
};

type RadioGroupProps = {
  /** Prefijo para los ids internos. Debe ser único en la página. */
  id: string;
  name: string;
  /** Pregunta visible del grupo. */
  legend: ReactNode;
  options: readonly RadioOption[];
  defaultValue?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  orientation?: "vertical" | "horizontal";
  /** `chips`: opciones en píldora (estilo «Paw Light»); `segments`: pocas y cortas, en una sola barra; `boxes`: cuadros iguales, dos por renglón, con su icono. Siguen siendo radios nativos. */
  appearance?: "radios" | "chips" | "segments" | "boxes";
  /** Con `chips`: cuadros con el icono arriba, a todo el ancho. */
  tiles?: boolean;
  /** Con `boxes`: cuántos por renglón; si no se dice, dos. */
  columns?: 1 | 4;
  /** Avisa del valor elegido; solo desde un Client Component (p. ej. para mostrar campos que dependen de él). */
  onValueChange?: (value: string) => void;
};

/** Grupo de opciones excluyentes con radios nativos, agrupados en un fieldset. */
export function RadioGroup({
  id,
  name,
  legend,
  options,
  defaultValue,
  hint,
  error,
  required,
  disabled,
  orientation = "vertical",
  appearance = "radios",
  tiles = false,
  columns,
  onValueChange,
}: RadioGroupProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset className={styles.group} disabled={disabled} aria-describedby={describedBy}>
      <legend className={styles.legend}>{legend}</legend>
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      <div className={styles.options} data-orientation={orientation} data-appearance={appearance} data-tiles={tiles || undefined} data-columns={columns}>
        {options.map((option, index) => {
          const optionId = `${id}-${index}`;
          const optionHintId = option.hint ? `${optionId}-hint` : undefined;
          return (
            <div key={option.value} className={styles.option}>
              <input
                id={optionId}
                className={styles.radio}
                type="radio"
                name={name}
                value={option.value}
                defaultChecked={defaultValue === option.value}
                required={required}
                // aria-invalid no aplica a radios; esta marca permite llevar el foco al grupo con error.
                data-invalid={error && index === 0 ? true : undefined}
                onChange={onValueChange ? (event) => onValueChange(event.currentTarget.value) : undefined}
                aria-describedby={[optionHintId, errorId].filter(Boolean).join(" ") || undefined}
              />
              <label htmlFor={optionId} className={styles.label}>
                {tiles ? (
                  <span className={styles.tileCircle} aria-hidden="true">
                    <Icon name={option.icon ?? option.tileIcon ?? "pawPrint"} />
                  </span>
                ) : appearance === "boxes" && option.icon ? (
                  <span className={styles.boxIcon}>
                    <Icon name={option.icon} />
                    <Icon name="check" />
                  </span>
                ) : option.icon ? (
                  <Icon name={option.icon} className={styles.optionIcon} />
                ) : null}
                {option.label}
                {option.hint ? (
                  <span id={optionHintId} className={styles.optionHint}>
                    {option.hint}
                  </span>
                ) : null}
              </label>
            </div>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className={styles.error}>
          <Icon name="warning" size="sm" />
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
