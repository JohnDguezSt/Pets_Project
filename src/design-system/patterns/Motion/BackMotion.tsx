"use client";

import { useEffect } from "react";
import { isStill } from "../../still";
import styles from "./BackMotion.module.css";

/** Lo que dura el cambio completo, con margen; después se quita la copia. */
const TURN_MS = 600;

/** Lo que se usa de la Navigation API, que TypeScript aún no trae. */
type NavigateEvent = Event & { navigationType: string; destination: { sameDocument: boolean }; hasUAVisualTransition?: boolean };
type NavigationTarget = {
  addEventListener(type: "navigate", listener: (event: NavigateEvent) => void): void;
  removeEventListener(type: "navigate", listener: (event: NavigateEvent) => void): void;
};

/** Una copia de la pantalla que se va: no se puede tocar ni la leen los lectores de pantalla. */
function copyOf(page: Element) {
  const ghost = document.createElement("div");
  ghost.className = styles.ghost!;
  ghost.inert = true;
  ghost.ariaHidden = "true";
  const place = page.getBoundingClientRect();
  ghost.style.setProperty("--ghost-top", `${place.top}px`);
  ghost.style.setProperty("--ghost-left", `${place.left}px`);
  ghost.style.setProperty("--ghost-width", `${place.width}px`);
  const copy = page.cloneNode(true) as HTMLElement;
  for (const open of copy.querySelectorAll("dialog, [popover]")) open.remove();
  for (const one of copy.querySelectorAll("[id], [name]")) {
    one.removeAttribute("id");
    one.removeAttribute("name");
  }
  // Lo escrito en un formulario (también la contraseña) no se queda en la copia.
  for (const field of copy.querySelectorAll("input, textarea")) (field as HTMLInputElement | HTMLTextAreaElement).value = "";
  ghost.append(copy);
  return ghost;
}

const visible = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find((one) => one.getClientRects().length > 0 && !one.closest(`.${styles.ghost}`));

/** De fuera hacia dentro: la pantalla y, donde varias comparten encabezado (Cuenta), la parte que cambia. */
const LEVELS = ["main", "[data-screen]"] as const;

/**
 * Salida y entrada al volver con el botón del navegador o del teléfono. Ahí React
 * cambia la pantalla al instante, sin `ViewTransition`: se deja una copia de la
 * que se va, que solo se desvanece, y la que llega aparece. Va una vez, en la
 * plantilla de toda la app.
 */
export function BackMotion() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ghost: HTMLElement | undefined;
    let leaving: { page: HTMLElement; ghost: HTMLElement }[] = [];
    let frame: HTMLElement | null | undefined;
    const clear = () => {
      clearTimeout(timer);
      ghost?.remove();
      delete frame?.dataset.back;
      ghost = frame = undefined;
      leaving = [];
    };
    // «navigate» avisa antes del cambio, cuando la que se va sigue a la vista.
    const { navigation } = window as Window & { navigation?: NavigationTarget };
    const onNavigate = (event: NavigateEvent) => {
      if (event.navigationType !== "traverse") return;
      clear();
      // Si el navegador ya mostró su propia animación (deslizar para volver), no se repite.
      if (!event.destination.sameDocument || event.hasUAVisualTransition || isStill()) return;
      leaving = LEVELS.flatMap((level) => visible(level) ?? []).map((page) => ({ page, ghost: copyOf(page) }));
      timer = setTimeout(clear, TURN_MS);
    };
    // Next cambia la pantalla en este mismo aviso; se mira justo antes de pintar, cuando ya está la nueva.
    const onPopState = (event: PopStateEvent) => {
      if (event.hasUAVisualTransition) return clear();
      requestAnimationFrame(() => {
        if (isStill()) return clear();
        // Lo primero que cambió. Si nada (un filtro, una ventana), no hay qué animar.
        const level = LEVELS.findIndex((one, index) => visible(one) && visible(one) !== leaving[index]?.page);
        frame = level < 0 ? null : visible(LEVELS[level]!)?.parentElement;
        if (!frame) return clear();
        ghost = leaving[level]?.ghost;
        if (ghost) frame.append(ghost);
        frame.dataset.back = "";
        clearTimeout(timer);
        timer = setTimeout(clear, TURN_MS);
      });
    };
    navigation?.addEventListener("navigate", onNavigate);
    window.addEventListener("popstate", onPopState);
    return () => {
      navigation?.removeEventListener("navigate", onNavigate);
      window.removeEventListener("popstate", onPopState);
      clear();
    };
  }, []);
  return null;
}
