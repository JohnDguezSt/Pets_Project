"use client";

import { type CSSProperties, useState } from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { formatAxisMonth, formatRecordDate, formatWeight, gramsTo } from "./format";
import styles from "./WeightDial.module.css";

export type WeightUnit = "kg" | "g" | "lb";
/** Un peso ya guardado. */
export type PastWeight = { on: string; grams: number };

const steps: Record<WeightUnit, number> = { kg: 0.1, g: 10, lb: 0.1 };
const digits: Record<WeightUnit, number> = { kg: 1, g: 0, lb: 1 };

/** «4,5» también se entiende; null si aún no es un número. */
const read = (text: string) => {
  const value = text.trim().replace(",", ".");
  return /^\d{1,7}(\.\d{0,3})?$/.test(value) ? Number(value) : null;
};

/**
 * Cuánto pesó: el número en grande, que se escribe o se mueve con los botones y
 * la regla. Con un peso anterior, la regla empieza ahí y se ve cuánto cambió.
 */
export function WeightDial({
  id,
  defaultValue = "",
  unit,
  past,
  today,
  error,
  onFilled,
}: {
  id: string;
  defaultValue?: string;
  unit: WeightUnit;
  /** Los anteriores, del más reciente al más antiguo. */
  past: readonly PastWeight[];
  today: string;
  error?: string;
  /** Si ya hay un número escrito. */
  onFilled?: (filled: boolean) => void;
}) {
  const t = getMessages().health;
  const [text, setText] = useState(defaultValue);
  const last = past[0];
  const before = last ? gramsTo(last.grams, unit) : null;
  const value = read(text);
  const step = steps[unit];
  const write = (next: string) => {
    setText(next);
    onFilled?.(next.trim() !== "");
  };
  const put = (next: number) => write(Math.max(step, next).toFixed(digits[unit]));
  /** Los botones y la regla parten del anterior mientras no se escriba uno. */
  const from = value ?? before ?? 0;

  // La regla no se mueve de lugar mientras se usa: la fija el anterior.
  const center = before ?? (read(defaultValue) || null);
  const reach = center === null ? 0 : Math.max(50 * step, Math.ceil((center * 0.25) / step) * step);
  const change = value !== null && value > 0 && before !== null ? Number((value - before).toFixed(digits[unit])) : null;
  const bars = [...past.slice(0, 3)].reverse().map((item) => ({ label: formatAxisMonth(item.on), value: gramsTo(item.grams, unit) }));
  if (value) bars.push({ label: t.weightDial.now, value });
  const low = Math.min(...bars.map((bar) => bar.value));
  const high = Math.max(...bars.map((bar) => bar.value));

  const shown = text || (before === null ? "0" : before.toFixed(digits[unit]));
  /** Cuántas cifras ocupa: da el ancho del campo y el tamaño de la letra. */
  const figures = Math.max(2, shown.length);

  return (
    <div className={styles.dial} style={{ "--dial-figures": figures } as CSSProperties}>
      <label htmlFor={id} className="visuallyHidden">
        {t.weightValue}
      </label>
      <div className={styles.number}>
        <button type="button" className={styles.step} aria-label={t.weightDial.less} disabled={from <= step} onClick={() => put(from - step)}>
          <Icon name="minus" />
        </button>
        <span className={styles.value}>
          <input
            id={id}
            name="value"
            inputMode="decimal"
            autoComplete="off"
            maxLength={8}
            required
            placeholder={before === null ? "0" : before.toFixed(digits[unit])}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}unit${error ? ` ${id}error` : ""}`}
            value={text}
            style={{ inlineSize: `${figures * 0.62}em` }}
            onChange={(event) => write(event.currentTarget.value)}
          />
          <span id={`${id}unit`} className={styles.unit}>
            {t.units[unit]}
          </span>
        </span>
        <button type="button" className={styles.step} aria-label={t.weightDial.more} onClick={() => put(from + step)}>
          <Icon name="plus" />
        </button>
      </div>
      {error ? (
        <p id={`${id}error`} className={styles.error}>
          <Icon name="warning" size="sm" />
          {error}
        </p>
      ) : null}
      {center === null ? null : (
        <input
          type="range"
          className={styles.ruler}
          aria-label={t.weightDial.ruler}
          aria-valuetext={`${from.toFixed(digits[unit])} ${t.units[unit]}`}
          min={Math.max(step, Number((center - reach).toFixed(digits[unit])))}
          max={Number((center + reach).toFixed(digits[unit]))}
          step={step}
          value={from}
          onChange={(event) => put(Number(event.currentTarget.value))}
        />
      )}
      {last && before !== null ? (
        <div className={styles.change}>
          <p>
            <b>
              {change === null
                ? formatWeight({ value: Number(before.toFixed(digits[unit])), unit, method: "scale" })
                : change === 0
                  ? t.weightDial.same
                  : t.weightDial.change(formatWeight({ value: Math.abs(change), unit, method: "scale" }), change > 0)}
            </b>
            <small>{change === null ? t.weightDial.lastOn(formatRecordDate(last.on, "day", "short")) : t.weightDial.than(last.on === today ? null : formatRecordDate(last.on, "day", "short"))}</small>
          </p>
          {bars.length > 1 ? (
            <div className={styles.bars} aria-hidden="true">
              {bars.map((bar, index) => (
                <span key={index} data-now={(value !== null && value > 0 && index === bars.length - 1) || undefined}>
                  <i style={{ blockSize: `${high === low ? 65 : 30 + (70 * (bar.value - low)) / (high - low)}%` }} />
                  {bar.label}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
