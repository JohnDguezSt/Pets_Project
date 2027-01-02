"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Popover } from "@/design-system/primitives";
import styles from "./InfoName.module.css";

/**
 * Un nombre que no todos conocen, con el icono de información: al tocar el
 * icono o el propio nombre sale un globo que lo explica (pedido del
 * responsable, 28 dic 2026: la explicación a la vista «es mucho texto»). Se
 * cierra al tocar en otro lado, al deslizar la página o con Escape.
 */
export function InfoName({
  name,
  label,
  text,
}: {
  /** Sin él queda solo el icono, en un botón redondo: lo que explica es la pantalla. */
  name?: string;
  /** Para quien no ve el icono; empieza con el nombre. */
  label: string;
  text: string;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    // Antes que la ventana que lo contiene: Escape cierra solo el globo.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
      button.current?.focus();
    };
    const listen = { capture: true, passive: true };
    // `scroll` no basta: en una página que cabe completa, deslizar no la mueve.
    for (const type of ["scroll", "touchmove", "wheel"]) window.addEventListener(type, close, listen);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      for (const type of ["scroll", "touchmove", "wheel"]) window.removeEventListener(type, close, listen);
      window.removeEventListener("keydown", onKeyDown, true);
      // Next conserva las pantallas que se ocultan: al volver no debe seguir abierto.
      close();
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={name ? styles.name : styles.round}
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {name ? <span className={styles.text}>{name}</span> : null}
        <Icon name="info" />
      </button>
      <Popover id={id} open={open} anchorRef={button} onDismiss={() => setOpen(false)} role="status" className={styles.balloon}>
        {text}
      </Popover>
    </>
  );
}
