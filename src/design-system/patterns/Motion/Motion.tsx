import { type ReactNode, ViewTransition } from "react";

/**
 * Entrada y salida de una pantalla (regla de Johnatan, 2026-12-18; maqueta,
 * sección 15): al navegar, la anterior se desvanece (150 ms) y la nueva sube y
 * aparece (250 ms). Los estilos están en styles/motion.css. Sin soporte del
 * navegador, simplemente no se anima. Con `calm` (despedida y recuerdo) la nueva
 * solo se funde, más despacio; con `turn` (sin sesión) espera a que la anterior se vaya.
 * Va por fuera de cualquier etiqueta: dentro de un `<div>` que entra o sale con la
 * pantalla, React no la anima.
 */
export function ScreenMotion({ calm = false, turn = false, children }: { calm?: boolean; turn?: boolean; children: ReactNode }) {
  return (
    <ViewTransition enter={calm ? "calmIn" : turn ? "turnIn" : "screenIn"} exit="screenOut" default="none">
      {children}
    </ViewTransition>
  );
}

/** El cielo de una pantalla: aparece y se va en su lugar; si las dos tienen, uno se funde con el otro. */
export function SkyMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition name="sky" enter="skyIn" exit="skyOut" share="skyChange" default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * Contenido que cambia en el mismo lugar (pestañas, filtros): el nuevo entra
 * desde el lado y el anterior se desvanece. Cambia `key` para que se anime, y
 * haz el cambio dentro de `startTransition`.
 */
export function SwapMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="tabIn" exit="tabOut" default="none">
      {children}
    </ViewTransition>
  );
}

/** Avisos: bajan y aparecen (220 ms); al irse, se desvanecen (160 ms). */
export function NoticeMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="toastIn" exit="toastOut" default="none">
      {children}
    </ViewTransition>
  );
}

/** Esqueletos: se desvanecen cuando llegan los datos. */
export function SkeletonMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition exit="skeletonOut" default="none">
      {children}
    </ViewTransition>
  );
}
