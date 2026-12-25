"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";

/**
 * Columna que se queda fija al desplazar. Escribe su alto en `--column-size`
 * para que el CSS sepa si cabe en la pantalla: si no cabe, primero sube hasta
 * mostrar su final y ahí se detiene.
 */
export function StickyColumn({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const column = ref.current;
    if (!column) return;
    const measure = () => column.style.setProperty("--column-size", `${column.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(column);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
