import type { ReactNode } from "react";
// Directo de su archivo: el índice traería a la plantilla los estilos de todas las piezas y cambiaría su orden.
import { BackMotion } from "@/design-system/patterns/Motion/BackMotion";
import { LeaveGuard } from "@/features/forms/LeaveGuard";
import styles from "./AppFrame.module.css";

/** Lo que envuelve a todas las pantallas; se queda puesto al pasar de una a otra. */
export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      {children}
      <LeaveGuard />
      <BackMotion />
    </div>
  );
}
