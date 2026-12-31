"use client";

import { type KeyboardEvent, useId, useRef, useState } from "react";
import { Icon, type IconName } from "../../icons";
import { Input } from "../Input/Input";
import { Popover } from "../Popover/Popover";
import styles from "./Combobox.module.css";

/** Una sugerencia: solo su texto, o además un detalle y un icono. */
export type Suggestion = string | { value: string; detail?: string; icon?: IconName };

type Shown = { value: string; label: string; detail?: string; icon?: IconName };

type ComboboxProps = {
  /** id del campo (lo da FormField). */
  id: string;
  name: string;
  /** Sugerencias; la persona puede escribir cualquier otro texto. */
  suggestions: readonly Suggestion[];
  /** Título sobre las sugerencias. */
  heading?: string;
  /** Lo escrito que no está en la lista se ofrece también, al final: «Usar «X»». */
  offerNew?: { label: (text: string) => string; detail: string };
  defaultValue?: string;
  /** Al escribir y al elegir. */
  onValueChange?: (value: string) => void;
  maxLength?: number;
  placeholder?: string;
  required?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

/** Sin acentos y en minúsculas: «Múltiple» se encuentra escribiendo «mul». */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/**
 * Campo de texto con sugerencias (maqueta, sección 14): patrón «combobox
 * editable con lista» de las WAI-ARIA APG. Lo escrito es el valor; la lista
 * solo ayuda a completarlo. El foco se queda en el campo; ↑ ↓ recorren las
 * sugerencias, Enter elige la resaltada y Esc cierra la lista.
 */
export function Combobox({
  id,
  name,
  suggestions,
  heading,
  offerNew,
  defaultValue = "",
  onValueChange,
  maxLength,
  placeholder,
  required,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
}: ComboboxProps) {
  const listId = `${id}-list`;
  const optionPrefix = `${useId()}-option`;
  const [value, setValue] = useState(defaultValue);
  /** Quien guarda lo escrito puede devolverlo como `defaultValue`: aquí cuenta con lo que empezó. */
  const [initial] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [navigation, setNavigation] = useState<"keyboard" | "pointer">("keyboard");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const query = fold(value);
  const items = suggestions.map((item): Shown => (typeof item === "string" ? { value: item, label: item } : { label: item.value, ...item }));
  const known = items.some((item) => fold(item.value) === query);
  const byName = (item: Shown) => fold(item.value).includes(query);
  // También busca en el detalle, pero primero van las que coinciden por su nombre.
  const matches = items
    .filter((item) => fold(`${item.value} ${item.detail ?? ""}`).includes(query) && fold(item.value) !== query)
    .sort((a, b) => Number(byName(b)) - Number(byName(a)));
  const saved = matches.length;
  // Al corregir, lo que ya decía el campo no se ofrece como nuevo.
  if (offerNew && query && !known && query !== fold(initial)) matches.push({ value: value.trim(), label: offerNew.label(value.trim()), detail: offerNew.detail, icon: "plus" });
  const visible = open && matches.length > 0;
  // Al cerrar, la lista se desvanece con lo último que mostró, sin cambiar de contenido ni de alto.
  const [shown, setShown] = useState({ list: matches, saved });
  const keyOf = (list: readonly Shown[]) => list.map((item) => item.label).join("\n");
  if (visible && keyOf(shown.list) !== keyOf(matches)) setShown({ list: matches, saved });

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const change = (next: string) => {
    setValue(next);
    onValueChange?.(next);
  };

  const choose = (index: number) => {
    const item = shown.list[index];
    if (item !== undefined) change(item.value);
    close();
    inputRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    setNavigation("keyboard");
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!open) setOpen(true);
        setActive((current) => Math.min(matches.length - 1, current + 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((current) => Math.max(-1, current - 1));
        break;
      case "Enter":
        // Con una sugerencia resaltada, Enter la elige en vez de enviar el formulario.
        if (visible && active >= 0) {
          event.preventDefault();
          choose(active);
        }
        break;
      case "Escape":
        if (visible) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        break;
      case "Tab":
        close();
        break;
    }
  };

  return (
    <span className={styles.wrapper} data-navigation={navigation}>
      <Input
        ref={inputRef}
        id={id}
        name={name}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        required={required}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={listId}
        aria-activedescendant={visible && active >= 0 ? `${optionPrefix}-${active}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          change(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!listRef.current?.contains(event.relatedTarget as Node | null)) close();
        }}
      />
      <Popover
        id={listId}
        open={visible}
        anchorRef={inputRef}
        onDismiss={close}
        matchWidth
        panelRef={listRef}
        role="listbox"
        aria-label={visible ? (document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent ?? undefined) : undefined}
        className={styles.list}
        onMouseDown={(event) => event.preventDefault()}
      >
        {heading && shown.saved > 0 ? (
          <span className={styles.heading} aria-hidden="true">
            {heading}
          </span>
        ) : null}
        {shown.list.map((item, index) => (
          <div
            key={item.label}
            id={`${optionPrefix}-${index}`}
            role="option"
            aria-selected={index === active}
            className={styles.option}
            data-active={index === active || undefined}
            onPointerMove={() => {
              setNavigation("pointer");
              setActive(index);
            }}
            onClick={() => choose(index)}
          >
            {item.icon ? <Icon name={item.icon} /> : null}
            <span className={styles.label}>
              {item.label}
              {item.detail ? <span className={styles.detail}> {item.detail}</span> : null}
            </span>
          </div>
        ))}
      </Popover>
    </span>
  );
}
