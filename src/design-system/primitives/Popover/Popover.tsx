"use client";

import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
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
/** Hacia arriba, la sombra inferior del panel cae hacia el campo: se le deja su propio sitio. */
const GAP_ABOVE = 16;
/** Alto con el que una lista recortada sigue siendo cómoda (unas tres opciones): no hace falta cambiarla de lado. */
const COMFORTABLE = 160;
/** Por debajo de esto solo se vería el borde del panel. */
const USABLE = 48;

/**
 * Panel flotante de las listas y el calendario (maqueta, sección 13).
 *
 * Va en la capa superior del navegador (API popover), así que ningún
 * contenedor con scroll o recorte lo tapa. Antes de mostrarse mide el espacio
 * libre: se abre hacia abajo si cabe (o si hay más sitio abajo) y hacia
 * arriba si no; se alinea a la izquierda del campo o, si no cabe, a la
 * derecha. Si cabe arriba, no tapa los botones fijos de abajo (`data-dock`):
 * «Guardar» sigue a la vista con la lista abierta. Si tampoco cabe a lo alto, se acorta y muestra la barra de scroll.
 *
 * Mientras está abierto sigue al campo cuadro a cuadro. En el teléfono el campo
 * se mueve sin avisar con un solo evento (sale el teclado, la página se desliza,
 * la lista se filtra), así que compara medidas en vez de esperar eventos. Una
 * vez abierto conserva su lado, para no saltar al escribir, salvo que deje de
 * servir.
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
  // Antes del efecto que lo coloca: al abrir debe usar lo de este render (la opción elegida).
  useLayoutEffect(() => {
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

    let side: "top" | "bottom" | undefined;
    const dockTop = () => {
      const docks = (anchor.closest("dialog") ?? document).querySelectorAll<HTMLElement>("[data-dock]");
      return Math.min(...Array.from(docks, (dock) => (dock.offsetHeight ? dock.getBoundingClientRect().top : Infinity)));
    };
    const place = () => {
      const box = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      const width = document.documentElement.clientWidth;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;

      if (matchWidth) panel.style.minInlineSize = `${box.width}px`;
      // Alto natural (con el tope de su CSS), sin límite de espacio. Medir puede
      // mover el scroll del panel: se devuelve a su sitio al terminar.
      const scrolled = panel.scrollTop;
      panel.style.setProperty("--popover-available", "100vh");
      const natural = panel.offsetHeight;
      const below = top + height - box.bottom - GAP - EDGE;
      const above = box.top - top - GAP_ABOVE - EDGE;
      const fitsAbove = natural <= above;
      const fitsBelow = natural <= below && (!fitsAbove || box.bottom + GAP + natural <= dockTop());
      const current = side === "top" ? above : below;
      const keep = side && ((side === "top" ? fitsAbove : fitsBelow) || (!fitsAbove && !fitsBelow && current >= COMFORTABLE));
      if (!keep) side = fitsBelow || (!fitsAbove && below >= above) ? "bottom" : "top";
      const down = side === "bottom";
      const available = Math.max(0, down ? below : above);
      panel.style.setProperty("--popover-available", `${available}px`);
      panel.scrollTop = scrolled;
      const panelHeight = Math.min(natural, available);
      const panelWidth = panel.offsetWidth;

      let left = box.left;
      if (left + panelWidth > width - EDGE) left = box.right - panelWidth;
      left = Math.max(EDGE, Math.min(left, width - EDGE - panelWidth));

      panel.style.insetBlockStart = `${down ? box.bottom + GAP : box.top - GAP_ABOVE - panelHeight}px`;
      panel.style.insetInlineStart = `${left}px`;
      panel.style.visibility = available < USABLE ? "hidden" : "";
      panel.dataset.placement = side;
    };

    /** Todo lo que cambia la posición: campo, parte visible de la pantalla y contenido del panel. */
    const measure = () => {
      const box = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      return [
        box.top,
        box.left,
        box.width,
        box.height,
        document.documentElement.clientWidth,
        viewport?.height ?? window.innerHeight,
        viewport?.offsetTop ?? 0,
        panel.scrollHeight,
      ].join();
    };

    place();
    placedRef.current?.(panel);

    let last = measure();
    let frame = requestAnimationFrame(function follow() {
      if (measure() !== last) {
        place();
        last = measure();
      }
      frame = requestAnimationFrame(follow);
    });

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.contains(target) || anchor.contains(target)) return;
      dismissRef.current();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      cancelAnimationFrame(frame);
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
