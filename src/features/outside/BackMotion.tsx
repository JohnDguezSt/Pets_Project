"use client";

import { useEffect } from "react";
import styles from "./OutsidePage.module.css";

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
  const copy = page.cloneNode(true) as HTMLElement;
  for (const one of copy.querySelectorAll("[id], [name]")) {
    one.removeAttribute("id");
    one.removeAttribute("name");
  }
  // Lo escrito en un formulario (también la contraseña) no se queda en la copia.
  for (const field of copy.querySelectorAll("input")) field.value = "";
  ghost.append(copy);
  return ghost;
}

/**
 * Salida y entrada al volver con el botón del navegador o del teléfono. Ahí React
 * cambia la pantalla al instante, sin `ViewTransition`: se deja una copia de la
 * que se va, que solo se desvanece, y la que llega sube y aparece.
 */
export function BackMotion() {
  useEffect(() => {
    const frame = [...document.querySelectorAll<HTMLElement>(`.${styles.outside}`)].find((one) => one.getClientRects().length > 0);
    if (!frame) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ghost: HTMLElement | undefined;
    const clear = () => {
      clearTimeout(timer);
      ghost?.remove();
      delete frame.dataset.back;
    };
    const turn = (leaving?: Element) => {
      clear();
      if (leaving) {
        ghost = copyOf(leaving);
        frame.append(ghost);
      }
      frame.dataset.back = "";
      timer = setTimeout(clear, TURN_MS);
    };
    // `navigate` avisa antes del cambio. En «popstate» Next ya cambió la pantalla: sin él, solo se anima la entrada.
    const { navigation } = window as Window & { navigation?: NavigationTarget };
    const onNavigate = (event: NavigateEvent) => {
      // Si el navegador ya mostró su propia animación (deslizar para volver), no se repite.
      if (event.navigationType !== "traverse" || !event.destination.sameDocument || event.hasUAVisualTransition) return;
      turn([...frame.children].find((one) => one.matches("main") && one.getClientRects().length > 0));
    };
    const onPopState = (event: PopStateEvent) => {
      if (!event.hasUAVisualTransition) turn();
    };
    if (navigation) navigation.addEventListener("navigate", onNavigate);
    else window.addEventListener("popstate", onPopState);
    return () => {
      navigation?.removeEventListener("navigate", onNavigate);
      window.removeEventListener("popstate", onPopState);
      clear();
    };
  }, []);
  return null;
}
