"use client";

import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { getMessages, locale } from "@/i18n";
import { Icon } from "../../icons";
import { Popover } from "../Popover/Popover";
import { Select } from "../Select/Select";
import {
  type CalendarDate,
  addDays,
  addMonths,
  clamp,
  daysInMonth,
  isValid,
  localToday,
  parts,
  toIso,
  weekday,
  withMonth,
} from "./dates";
import styles from "./DatePicker.module.css";

type DatePickerProps = {
  /** «24 dic 2026» en vez de «24 de diciembre de 2026», donde el campo es angosto. */
  short?: boolean;
  /** id del campo (lo da FormField). La etiqueta `<label for>` lo nombra. */
  id: string;
  /** Nombre con el que viaja la fecha (AAAA-MM-DD) en el formulario. */
  name?: string;
  defaultValue?: string;
  onValueChange?: (value: CalendarDate | "") => void;
  /** Primer y último día que se pueden elegir (AAAA-MM-DD). */
  min?: CalendarDate;
  max?: CalendarDate;
  /** Día marcado como «hoy» (AAAA-MM-DD); por defecto, el del dispositivo. */
  today?: CalendarDate;
  disabled?: boolean;
  required?: boolean;
  /** Campo opcional: agrega «Borrar» para volver a dejarlo vacío. */
  clearable?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

const DEFAULT_MIN = "1900-01-01";

/** Primera letra en mayúscula: «marzo» → «Marzo». */
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/**
 * Campo de fecha con calendario propio (maqueta, sección 13); sustituye al
 * `<input type="date">` del navegador en toda la app.
 *
 * Patrón «date picker dialog» de las WAI-ARIA APG: el campo abre un panel no
 * modal con mes y año (listas propias), flechas de mes y la cuadrícula de
 * días. Teclado en la cuadrícula: flechas (día y semana), Inicio/Fin (semana),
 * Re Pág/Av Pág (mes; con Mayús, año), Enter o Espacio para elegir y Esc para
 * cerrar y volver al campo. Al abrir, el foco va al día elegido.
 */
export function DatePicker({
  short = false,
  id,
  name,
  defaultValue,
  onValueChange,
  min = DEFAULT_MIN,
  max,
  today: todayProp,
  disabled,
  required,
  clearable = false,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
}: DatePickerProps) {
  const t = getMessages().ui.datePicker;
  const dialogId = `${id}-calendar`;
  const captionId = `${useId()}-caption`;
  // El reloj del dispositivo solo se lee al abrir (nunca durante el render del servidor).
  const [deviceToday, setDeviceToday] = useState<CalendarDate>();
  const today = todayProp ?? deviceToday ?? "";
  const [value, setValue] = useState<CalendarDate | "">(isValid(defaultValue) ? defaultValue : "");
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState<CalendarDate>(() => clamp(value || todayProp || max || min, min, max));
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLTableElement>(null);
  /** El foco debe seguir al día resaltado (al abrir y con las flechas, no al usar las listas). */
  const followFocus = useRef(false);

  const formats = useMemo(
    () => ({
      short: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }),
      long: new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }),
      month: new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }),
      monthYear: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }),
      narrow: new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }),
    }),
    [],
  );
  const asDate = (date: CalendarDate) => new Date(`${date}T00:00:00Z`);

  const view = parts(focused);
  const minParts = parts(min);
  const maxParts = max ? parts(max) : undefined;
  const firstOfView = toIso(view.year, view.month, 1);
  const lastOfView = toIso(view.year, view.month, daysInMonth(view.year, view.month));
  const canGoBack = firstOfView > min;
  const canGoForward = !max || lastOfView < max;

  const show = () => {
    if (disabled) return;
    const now = todayProp ?? localToday();
    setDeviceToday(now);
    followFocus.current = true;
    setFocused(clamp(value || now, min, max));
    setOpen(true);
  };

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  const choose = (date: CalendarDate) => {
    if (date < min || (max && date > max)) return;
    setValue(date);
    if (date !== value) onValueChange?.(date);
    close(true);
  };

  const move = (date: CalendarDate) => {
    followFocus.current = true;
    setFocused(clamp(date, min, max));
  };

  // Lleva el foco al día resaltado al abrir y al moverse con el teclado.
  useEffect(() => {
    if (!open || !followFocus.current) return;
    followFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus();
  }, [open, focused]);

  // Si el foco sale del calendario (Tab fuera), se cierra.
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (next && !panel.contains(next) && next !== triggerRef.current) setOpen(false);
    };
    panel.addEventListener("focusout", onFocusOut);
    return () => panel.removeEventListener("focusout", onFocusOut);
  }, [open]);

  const onGridKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const weekStart = t.weekStartsOn;
    const offset = (weekday(focused) - weekStart + 7) % 7;
    const moves: Record<string, () => CalendarDate> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      Home: () => addDays(focused, -offset),
      End: () => addDays(focused, 6 - offset),
      PageUp: () => addMonths(focused, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, event.shiftKey ? 12 : 1),
    };
    const next = moves[event.key];
    if (!next) return;
    event.preventDefault();
    move(next());
  };

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close(true);
  };

  // Cuadrícula del mes: huecos antes del día 1 y semanas completas.
  const leading = (weekday(firstOfView) - t.weekStartsOn + 7) % 7;
  const cells: (CalendarDate | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth(view.year, view.month) }, (_, index) => toIso(view.year, view.month, index + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
  // 2023-01-01 fue domingo: de ahí salen los nombres de los días.
  const weekdays = Array.from({ length: 7 }, (_, index) => toIso(2023, 0, 1 + ((index + t.weekStartsOn) % 7)));

  const maxYear = maxParts?.year ?? parts(today || focused).year + 10;
  const years = Array.from({ length: maxYear - minParts.year + 1 }, (_, index) => String(maxYear - index));
  const months = Array.from({ length: 12 }, (_, month) => ({
    value: String(month),
    label: capitalize(formats.month.format(asDate(toIso(2023, month, 1)))),
    disabled:
      (view.year === minParts.year && month < minParts.month) ||
      (maxParts !== undefined && view.year === maxParts.year && month > maxParts.month),
  }));

  return (
    <span className={styles.wrapper}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            show();
          }
        }}
      >
        <Icon name="calendar" className={styles.icon} />
        <span className={styles.value} data-placeholder={value ? undefined : true}>
          {value ? formats[short ? "short" : "long"].format(asDate(value)) : t.placeholder}
        </span>
        <Icon name="chevronDown" size="sm" className={styles.chevron} />
      </button>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <Popover
        id={dialogId}
        open={open}
        anchorRef={triggerRef}
        onDismiss={() => close(false)}
        panelRef={panelRef}
        role="dialog"
        aria-label={t.dialog}
        className={styles.calendar}
        onKeyDown={onPanelKeyDown}
      >
        <div className={styles.header}>
          <button
            type="button"
            className={styles.round}
            aria-label={t.previousMonth}
            disabled={!canGoBack}
            onClick={() => setFocused(clamp(addMonths(focused, -1), min, max))}
          >
            <Icon name="arrowLeft" size="sm" />
          </button>
          <Select
            id={`${id}-month`}
            aria-label={t.month}
            size="sm"
            className={styles.month}
            options={months}
            value={String(view.month)}
            onValueChange={(month) => setFocused(clamp(withMonth(focused, view.year, Number(month), view.day), min, max))}
          />
          <Select
            id={`${id}-year`}
            aria-label={t.year}
            size="sm"
            className={styles.year}
            options={years.map((year) => ({ value: year, label: year }))}
            value={String(view.year)}
            onValueChange={(year) => setFocused(clamp(withMonth(focused, Number(year), view.month, view.day), min, max))}
          />
          <button
            type="button"
            className={styles.round}
            aria-label={t.nextMonth}
            disabled={!canGoForward}
            onClick={() => setFocused(clamp(addMonths(focused, 1), min, max))}
          >
            <Icon name="arrowRight" size="sm" />
          </button>
        </div>

        {/* Mes y año a la vista: nombra la cuadrícula y se anuncia al cambiar de mes. */}
        <p id={captionId} className="visuallyHidden" aria-live="polite">
          {formats.monthYear.format(asDate(firstOfView))}
        </p>
        <table ref={gridRef} role="grid" className={styles.grid} aria-labelledby={captionId} onKeyDown={onGridKeyDown}>
          <thead>
            <tr>
              {weekdays.map((day) => (
                <th key={day} scope="col" abbr={formats.weekday.format(asDate(day))} className={styles.weekday}>
                  {formats.narrow.format(asDate(day))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, row) => (
              <tr key={row}>
                {week.map((date, column) =>
                  date ? (
                    <td key={date} aria-selected={date === value}>
                      <button
                        type="button"
                        className={styles.day}
                        data-date={date}
                        tabIndex={date === focused ? 0 : -1}
                        aria-label={formats.long.format(asDate(date))}
                        aria-current={date === today ? "date" : undefined}
                        disabled={date < min || (max !== undefined && date > max)}
                        onClick={() => choose(date)}
                      >
                        {parts(date).day}
                      </button>
                    </td>
                  ) : (
                    <td key={`empty-${column}`} />
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.link}
            disabled={!today || today < min || (max !== undefined && today > max)}
            onClick={() => choose(today)}
          >
            {t.today}
          </button>
          {clearable && value ? (
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                setValue("");
                onValueChange?.("");
                close(true);
              }}
            >
              {t.clear}
            </button>
          ) : null}
          <button type="button" className={styles.link} onClick={() => close(true)}>
            {t.close}
          </button>
        </div>
      </Popover>
    </span>
  );
}
