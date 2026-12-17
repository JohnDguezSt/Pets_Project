"use client";

import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import styles from "./Popover.module.css";

type PopoverProps = {
  id: string;
  open: boolean;
  /** Campo o botón junto al que se abre. */
  anchorRef: RefObject<HTMLElement | null>;
  /** Se cierra al tocar fuera (el campo y el propio panel no cuentan como «fuera»). */
  onDismiss: () => void;
  /** Mismo ancho que el campo como mínimo (listas). */
  matchWidth?: boolean;
  /** Tras colocarlo; por ejemplo, para mostrar la opción elegida. */
  onPlaced?: (panel: HTMLElement) => void;
  className?: string;
  children: ReactNode;
} & Pick<
  React.HTMLAttributes<HTMLDivElement>,
  "role" | "aria-label" | "aria-labelledby" | "aria-modal" | "onKeyDown" | "onMouseDown"
> & { panelRef?: RefObject<HTMLDivElement | null> };

/** Separación entre el campo y el panel, y margen mínimo con el borde de la pantalla. */
const GAP = 8;
const EDGE = 8;

/**
 * Panel flotante de las listas y el calendario (maqueta, sección 13).
 *
 * Va en la capa superior del navegador (API popover), así que ningún
 * contenedor con scroll o recorte lo tapa. Antes de mostrarse mide el espacio
 * libre: se abre hacia abajo si cabe (o si hay más sitio abajo) y hacia
 * arriba si no; se alinea a la izquierda del campo o, si no cabe, a la
 * derecha. Si tampoco cabe a lo alto, se acorta y muestra la barra de scroll.
 * Se recoloca al hacer scroll o cambiar el tamaño de la ventana.
 */
export function Popover({
  id,
  open,
  anchorRef,
  onDismiss,
  matchWidth = false,
  onPlaced,
  className,
  children,
  panelRef,
  ...aria
}: PopoverProps) {
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = panelRef ?? ownRef;
  const dismissRef = useRef(onDismiss);
  const placedRef = useRef(onPlaced);
  useEffect(() => {
    dismissRef.current = onDismiss;
    placedRef.current = onPlaced;
  });

  useLayoutEffect(() => {
    const panel = ref.current;
    const anchor = anchorRef.current;
    if (!panel || !anchor) return;
    if (!open) {
      if (panel.matches(":popover-open")) panel.hidePopover();
      return;
    }
    if (!panel.matches(":popover-open")) panel.showPopover();

    const place = () => {
      const box = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      const width = document.documentElement.clientWidth;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;

      if (matchWidth) panel.style.minInlineSize = `${box.width}px`;
      // Alto natural (con el tope de su CSS), sin límite de espacio.
      panel.style.setProperty("--popover-available", "100vh");
      const natural = panel.offsetHeight;
      const below = top + height - box.bottom - GAP - EDGE;
      const above = box.top - top - GAP - EDGE;
      const down = natural <= below || below >= above;
      const available = Math.max(0, down ? below : above);
      panel.style.setProperty("--popover-available", `${available}px`);
      const panelHeight = Math.min(natural, available);
      const panelWidth = panel.offsetWidth;

      let left = box.left;
      if (left + panelWidth > width - EDGE) left = box.right - panelWidth;
      left = Math.max(EDGE, Math.min(left, width - EDGE - panelWidth));

      panel.style.insetBlockStart = `${down ? box.bottom + GAP : box.top - GAP - panelHeight}px`;
      panel.style.insetInlineStart = `${left}px`;
      panel.dataset.placement = down ? "bottom" : "top";
    };

    place();
    placedRef.current?.(panel);

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.contains(target) || anchor.contains(target)) return;
      dismissRef.current();
    };
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, anchorRef, matchWidth, ref]);

  return (
    <div
      {...aria}
      ref={ref}
      id={id}
      popover="manual"
      className={className ? `${styles.panel} ${className}` : styles.panel}
    >
      {children}
    </div>
  );
}
