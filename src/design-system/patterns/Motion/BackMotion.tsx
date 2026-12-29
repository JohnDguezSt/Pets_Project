"use client";

import { useEffect } from "react";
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

const visibleMain = () => [...document.querySelectorAll("main")].find((one) => one.getClientRects().length > 0 && !one.closest(`.${styles.ghost}`));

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
    let leaving: HTMLElement | undefined;
    let frame: HTMLElement | null | undefined;
    const clear = () => {
      clearTimeout(timer);
      ghost?.remove();
      delete frame?.dataset.back;
      ghost = leaving = frame = undefined;
    };
    // «navigate» avisa antes del cambio, cuando la que se va sigue a la vista.
    const { navigation } = window as Window & { navigation?: NavigationTarget };
    const onNavigate = (event: NavigateEvent) => {
      if (event.navigationType !== "traverse") return;
      clear();
      // Si el navegador ya mostró su propia animación (deslizar para volver), no se repite.
      if (!event.destination.sameDocument || event.hasUAVisualTransition) return;
      leaving = visibleMain();
      if (!leaving) return;
      ghost = copyOf(leaving);
      timer = setTimeout(clear, TURN_MS);
    };
    // Next cambia la pantalla en este mismo aviso; se mira justo antes de pintar, cuando ya está la nueva.
    const onPopState = (event: PopStateEvent) => {
      if (event.hasUAVisualTransition) return clear();
      requestAnimationFrame(() => {
        const arriving = visibleMain();
        // Si es la misma (un filtro, una ventana), no hay nada que animar.
        if (!arriving || arriving === leaving) return clear();
        frame = arriving.parentElement;
        if (!frame) return;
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
