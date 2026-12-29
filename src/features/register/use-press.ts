"use client";

import { type KeyboardEvent, type SyntheticEvent, useEffect, useRef } from "react";

/** Lo mínimo que un botón se queda abajo: un toque muy rápido también debe verse. */
const MIN_DOWN_MS = 130;

/** Marca el botón con `data-down` mientras se presiona, igual con el dedo, el ratón o el teclado. */
export function usePress() {
  const since = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const down = (event: SyntheticEvent<HTMLElement>) => {
    clearTimeout(timer.current);
    since.current = performance.now();
    event.currentTarget.dataset.down = "";
  };
  const up = (event: SyntheticEvent<HTMLElement>) => {
    const target = event.currentTarget;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => delete target.dataset.down, Math.max(0, MIN_DOWN_MS - (performance.now() - since.current)));
  };
  return {
    onPointerDown: down,
    onPointerUp: up,
    onPointerCancel: up,
    onPointerLeave: up,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (!event.repeat && (event.key === "Enter" || event.key === " ")) down(event);
    },
    onKeyUp: up,
    onBlur: up,
  };
}
