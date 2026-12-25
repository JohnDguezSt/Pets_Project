"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Tooltips.module.css";

/** Espera con el cursor encima, para que no parpadee al pasar de largo. */
const HOVER_DELAY = 350;
/** Mantener presionado, en pantallas táctiles. */
const PRESS_DELAY = 450;
/** Lo que sigue a la vista al soltar el dedo. */
const PRESS_LINGER = 1500;
/** Separación con el botón y margen mínimo con el borde de la pantalla. */
const GAP = 8;

/** Botón o enlace que solo muestra un icono: tiene nombre accesible, pero nada de texto ni una foto. */
function iconButton(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const control = target.closest<HTMLElement>("button, a, summary, [role='button']");
  if (!control?.ariaLabel || !control.querySelector("svg") || control.querySelector("img")) return null;
  // innerText: un texto oculto por el tamaño de la pantalla no cuenta.
  return control.innerText.trim() ? null : control;
}

/**
 * Etiqueta flotante de TODOS los botones de solo icono (regla de Johnatan,
 * 2026-12-22). Va una sola vez, en el layout: los reconoce sola y usa su
 * `aria-label`, así que un botón nuevo no necesita nada más.
 *
 * Sale con el cursor, con el foco del teclado y, en el teléfono, al mantener
 * presionado (soltar no activa el botón). Esc la quita. Es solo visual: el
 * lector de pantalla ya dice el nombre del botón.
 */
export function Tooltips() {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");

  useEffect(() => {
    const tip = ref.current;
    if (!tip) return;
    let anchor: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pressed = false;

    const hide = () => {
      clearTimeout(timer);
      anchor = null;
      if (tip.matches(":popover-open")) tip.hidePopover();
    };
    const show = (control: HTMLElement) => {
      if (!control.isConnected || !control.ariaLabel) return;
      anchor = control;
      // El texto se escribe antes de medir; React conserva el mismo valor.
      tip.textContent = control.ariaLabel;
      setText(control.ariaLabel);
      // Se vuelve a abrir para quedar encima de cualquier ventana.
      if (tip.matches(":popover-open")) tip.hidePopover();
      tip.showPopover();
      const box = control.getBoundingClientRect();
      const above = box.top - GAP - tip.offsetHeight;
      const left = box.left + (box.width - tip.offsetWidth) / 2;
      const last = document.documentElement.clientWidth - GAP - tip.offsetWidth;
      tip.style.insetBlockStart = `${above >= GAP ? above : box.bottom + GAP}px`;
      tip.style.insetInlineStart = `${Math.max(GAP, Math.min(left, last))}px`;
    };
    const showAfter = (control: HTMLElement, delay: number, then?: () => void) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        show(control);
        then?.();
      }, delay);
    };

    const onOver = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const control = iconButton(event.target);
      if (control === anchor) return;
      hide();
      if (control) showAfter(control, HOVER_DELAY);
    };
    const onDown = (event: PointerEvent) => {
      hide();
      pressed = false;
      const control = event.pointerType === "touch" ? iconButton(event.target) : null;
      if (control) showAfter(control, PRESS_DELAY, () => (pressed = true));
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      clearTimeout(timer);
      if (pressed) timer = setTimeout(hide, PRESS_LINGER);
    };
    // Tras mantener presionado, soltar no activa el botón ni abre el menú del enlace.
    const onClick = (event: MouseEvent) => {
      if (!pressed) return hide();
      pressed = false;
      event.preventDefault();
      event.stopPropagation();
    };
    const onMenu = (event: MouseEvent) => {
      if (pressed && iconButton(event.target)) event.preventDefault();
    };
    const onFocus = (event: FocusEvent) => {
      const control = iconButton(event.target);
      if (control?.matches(":focus-visible")) show(control);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };

    const options = { capture: true, passive: true };
    document.addEventListener("pointerover", onOver, options);
    document.addEventListener("pointerdown", onDown, options);
    document.addEventListener("pointerup", onUp, options);
    document.addEventListener("pointercancel", hide, options);
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onMenu, true);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", hide);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", hide, options);
    return () => {
      hide();
      document.removeEventListener("pointerover", onOver, options);
      document.removeEventListener("pointerdown", onDown, options);
      document.removeEventListener("pointerup", onUp, options);
      document.removeEventListener("pointercancel", hide, options);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("contextmenu", onMenu, true);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", hide, options);
    };
  }, []);

  return (
    <div ref={ref} popover="manual" aria-hidden="true" className={styles.tooltip} data-testid="tooltip">
      {text}
    </div>
  );
}
