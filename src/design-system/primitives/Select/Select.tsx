"use client";

import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "../../icons";
import { Popover } from "../Popover/Popover";
import styles from "./Select.module.css";

export type SelectOption = { value: string; label: string; disabled?: boolean };
export type SelectGroup = { label: string; options: readonly SelectOption[] };
export type SelectItem = SelectOption | SelectGroup;

type SelectProps = {
  /** id del campo (lo da FormField). La etiqueta `<label for>` lo nombra. */
  id: string;
  /** Nombre con el que viaja en el formulario (campo oculto). */
  name?: string;
  options: readonly SelectItem[];
  /** Valor controlado. Sin él, el componente guarda el suyo a partir de `defaultValue`. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Texto cuando aún no hay opción elegida. */
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  size?: "md" | "sm";
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

const isGroup = (item: SelectItem): item is SelectGroup => "options" in item;

/** Sin acentos y en minúsculas: «Hurón» se encuentra escribiendo «hu». */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Saltos de Re Pág / Av Pág. */
const PAGE = 10;
/** Tiempo para seguir escribiendo la búsqueda por teclado. */
const TYPEAHEAD_MS = 600;

/**
 * Lista desplegable propia (maqueta, sección 13); sustituye al `<select>` del
 * navegador en toda la app.
 *
 * Patrón «combobox de solo selección» de las WAI-ARIA APG: el foco se queda en
 * el campo y la opción resaltada se anuncia con aria-activedescendant.
 * Teclado: ↑ ↓, Inicio, Fin, Re Pág, Av Pág, escribir para buscar, Enter o
 * Espacio para elegir, Esc para cerrar. Al abrir, la lista se centra en la
 * opción elegida. El valor viaja en un campo oculto con `name`.
 */
export function Select({
  id,
  name,
  options,
  value: controlled,
  defaultValue = "",
  onValueChange,
  placeholder,
  disabled,
  required,
  size = "md",
  className,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
}: SelectProps) {
  const listId = `${id}-list`;
  const optionPrefix = `${useId()}-option`;
  const [own, setOwn] = useState(defaultValue);
  const value = controlled ?? own;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [navigation, setNavigation] = useState<"keyboard" | "pointer">("keyboard");
  const [listLabel, setListLabel] = useState<string | undefined>(ariaLabel);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", timer: 0 });

  const flat = useMemo(() => options.flatMap((item) => (isGroup(item) ? item.options : [item])), [options]);
  const selectedIndex = flat.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? flat[selectedIndex] : undefined;

  useEffect(() => () => window.clearTimeout(typed.current.timer), []);

  const enabled = (index: number) => index >= 0 && index < flat.length && !flat[index]!.disabled;
  const firstEnabled = () => flat.findIndex((option) => !option.disabled);
  const lastEnabled = () => flat.findLastIndex((option) => !option.disabled);
  /** Siguiente opción habilitada en la dirección indicada, sin salirse de la lista. */
  const step = (from: number, delta: number) => {
    let index = Math.max(0, Math.min(flat.length - 1, from + delta));
    const direction = delta >= 0 ? 1 : -1;
    while (index >= 0 && index < flat.length && !enabled(index)) index += direction;
    return enabled(index) ? index : from;
  };

  const show = (start?: number) => {
    if (disabled) return;
    setListLabel(ariaLabel ?? document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent ?? undefined);
    setActive(start ?? (enabled(selectedIndex) ? selectedIndex : firstEnabled()));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    typed.current.text = "";
  };

  const choose = (index: number) => {
    const option = flat[index];
    if (option && !option.disabled) {
      if (controlled === undefined) setOwn(option.value);
      if (option.value !== value) onValueChange?.(option.value);
    }
    close();
    triggerRef.current?.focus();
  };

  /** Deja visible la opción resaltada; al abrir, la centra. */
  const reveal = (index: number, center: boolean) => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>(`#${CSS.escape(`${optionPrefix}-${index}`)}`);
    if (!list || !item) return;
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (center) list.scrollTop = top - (list.clientHeight - item.offsetHeight) / 2;
    else if (top < list.scrollTop) list.scrollTop = top - list.clientHeight * 0.1;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight * 0.9;
  };

  useEffect(() => {
    if (open && navigation === "keyboard") reveal(active, false);
    // reveal solo lee el DOM; no hace falta como dependencia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open, navigation]);

  const search = (key: string) => {
    const state = typed.current;
    window.clearTimeout(state.timer);
    state.text += fold(key);
    state.timer = window.setTimeout(() => (state.text = ""), TYPEAHEAD_MS);
    // Repetir la misma letra recorre las opciones que empiezan por ella.
    const repeated = state.text.length > 1 && [...state.text].every((char) => char === state.text[0]);
    const query = repeated ? state.text[0]! : state.text;
    const from = open ? active : selectedIndex;
    const start = repeated || state.text.length === 1 ? from + 1 : Math.max(from, 0);
    for (let offset = 0; offset < flat.length; offset++) {
      const index = (start + offset) % flat.length;
      if (enabled(index) && fold(flat[index]!.label).startsWith(query)) return index;
    }
    return -1;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const { key, altKey, ctrlKey, metaKey } = event;
    const printable = key.length === 1 && !ctrlKey && !metaKey && !altKey;
    setNavigation("keyboard");

    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) {
        event.preventDefault();
        show();
      } else if (key === "Home" || key === "End") {
        event.preventDefault();
        show(key === "Home" ? firstEnabled() : lastEnabled());
      } else if (printable) {
        const found = search(key);
        if (found >= 0) show(found);
      }
      return;
    }

    if (printable && key !== " ") {
      event.preventDefault();
      const found = search(key);
      if (found >= 0) setActive(found);
      return;
    }
    if (key === " " && typed.current.text) {
      event.preventDefault();
      const found = search(key);
      if (found >= 0) setActive(found);
      return;
    }

    switch (key) {
      case "ArrowDown":
        event.preventDefault();
        setActive(step(active, 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        if (altKey) choose(active);
        else setActive(step(active, -1));
        break;
      case "Home":
        event.preventDefault();
        setActive(firstEnabled());
        break;
      case "End":
        event.preventDefault();
        setActive(lastEnabled());
        break;
      case "PageDown":
        event.preventDefault();
        setActive(step(active, PAGE));
        break;
      case "PageUp":
        event.preventDefault();
        setActive(step(active, -PAGE));
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(active);
        break;
      case "Escape":
        // Solo cierra la lista, no el panel o diálogo que la contenga.
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      case "Tab":
        choose(active);
        break;
    }
  };

  const renderOption = (option: SelectOption) => {
    const current = flat.indexOf(option);
    const isSelected = option.value === value;
    return (
      <div
        key={`${current}-${option.value}`}
        id={`${optionPrefix}-${current}`}
        role="option"
        aria-selected={isSelected}
        aria-disabled={option.disabled || undefined}
        className={styles.option}
        data-active={current === active || undefined}
        onPointerMove={() => {
          if (option.disabled) return;
          setNavigation("pointer");
          setActive(current);
        }}
        onClick={() => choose(current)}
      >
        <span className={styles.optionLabel}>{option.label}</span>
        {isSelected ? <Icon name="check" size="sm" className={styles.check} /> : null}
      </div>
    );
  };

  return (
    <span
      className={className ? `${styles.wrapper} ${className}` : styles.wrapper}
      data-size={size}
      data-navigation={navigation}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        className={styles.trigger}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${optionPrefix}-${active}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={(event) => {
          // Abierta con el dedo o el ratón: sin el contorno de teclado (event.detail = 0 si vino del teclado).
          if (event.detail > 0) setNavigation("pointer");
          if (open) close();
          else show();
        }}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!listRef.current?.contains(event.relatedTarget as Node | null)) close();
        }}
      >
        <span className={styles.value} data-placeholder={selected ? undefined : true}>
          {selected?.label ?? placeholder ?? ""}
        </span>
        <Icon name="chevronDown" size="sm" className={styles.chevron} />
      </button>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <Popover
        id={listId}
        open={open}
        anchorRef={triggerRef}
        onDismiss={close}
        matchWidth
        panelRef={listRef}
        role="listbox"
        aria-label={open ? listLabel : undefined}
        className={styles.list}
        // El foco se queda en el campo al tocar una opción o la barra de scroll.
        onMouseDown={(event) => event.preventDefault()}
        onPlaced={() => reveal(active, true)}
      >
        {options.map((item, groupIndex) =>
          isGroup(item) ? (
            <div key={`group-${groupIndex}`} role="group" aria-labelledby={`${optionPrefix}-group-${groupIndex}`}>
              <div id={`${optionPrefix}-group-${groupIndex}`} className={styles.groupLabel} role="presentation">
                {item.label}
              </div>
              {item.options.map(renderOption)}
            </div>
          ) : (
            renderOption(item)
          ),
        )}
      </Popover>
    </span>
  );
}
