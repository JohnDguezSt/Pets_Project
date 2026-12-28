import { useId } from "react";
import styles from "./Wave.module.css";

export type WaveShape = { size: "phone" | "tablet" | "desktop"; width: number; height: number; back: string; front: string };

/**
 * La colina (maqueta limpia, 28 dic 2026): dos lomas, la suave detrás, con
 * degradado y grano en la sombra. Llena su contenedor, dibuja la forma de cada
 * tamaño y solo se estira a lo ancho. Colores: --color-wave*, según `data-sky`.
 */
export function Wave({ shapes }: { shapes: readonly WaveShape[] }) {
  const id = useId();
  return shapes.map(({ size, width, height, back, front }) => {
    const key = `${id}${size}`;
    return (
      <svg
        key={size}
        data-size={size}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className={styles.wave}
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          {(["back", "front"] as const).map((layer) => (
            <linearGradient key={layer} id={`${key}${layer}`} x1="0" y1="0" x2="0" y2="1">
              <stop className={styles[layer]} />
              <stop offset="1" className={styles[`${layer}Low`]} />
            </linearGradient>
          ))}
          <linearGradient id={`${key}fade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.25" className={styles.fadeStart} />
            <stop offset="1" className={styles.fadeEnd} />
          </linearGradient>
          <mask id={`${key}shade`}>
            <path d={front} fill={`url(#${key}fade)`} />
          </mask>
          <pattern id={`${key}grain`} width="96" height="96" patternUnits="userSpaceOnUse">
            <image href="/texturas/grano.png" width="96" height="96" />
          </pattern>
        </defs>
        <path d={back} fill={`url(#${key}back)`} />
        <path d={front} fill={`url(#${key}front)`} />
        <path d={front} fill={`url(#${key}grain)`} mask={`url(#${key}shade)`} />
      </svg>
    );
  });
}
