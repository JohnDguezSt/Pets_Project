import { useId } from "react";
import type { Sky } from "./sky";
import styles from "./HomeSky.module.css";

/**
 * La onda de cada tamaño, dibujada desde arriba de la pantalla: dos lomas, la
 * suave detrás. Solo se estira a lo ancho.
 */
const waves = [
  {
    size: "phone",
    width: 360,
    height: 330,
    back: "M0 196C60 150 130 158 200 186S310 214 360 172V290C300 316 240 288 170 296S50 316 0 292Z",
    front: "M0 226C70 186 140 196 214 214S320 236 360 204V282C300 306 240 278 170 286S50 306 0 282Z",
  },
  {
    size: "tablet",
    width: 820,
    height: 460,
    back: "M0 250C140 170 320 190 480 238S700 280 820 200V390C700 430 540 384 380 394S120 430 0 396Z",
    front: "M0 300C140 230 330 250 490 288S710 320 820 256V376C700 416 540 370 380 380S120 416 0 382Z",
  },
  {
    size: "desktop",
    width: 1440,
    height: 520,
    back: "M0 330C80 340 160 310 240 270C420 180 640 210 860 262S1240 300 1440 200V432C1240 486 1040 420 800 440S440 480 240 440C160 424 80 440 0 470Z",
    front: "M0 380C80 386 150 366 240 330C440 250 660 280 880 316S1260 346 1440 270V416C1240 470 1040 404 800 424S440 464 240 424C160 408 80 424 0 452Z",
  },
] as const;

const cloud = "M20 70C4 70 0 52 14 46C10 26 36 16 50 28C60 4 104 2 112 28C130 14 156 24 154 44C176 42 190 56 178 70Z";

/**
 * El cielo y la colina de Inicio (28 dic 2026): el color de la onda llega hasta
 * arriba, con nubes muy lentas y el tono de la hora. `at` fija la hora en el catálogo.
 */
export function HomeSky({ at }: { at?: Sky }) {
  const id = useId();
  return (
    <div className={styles.sky} data-sky={at} aria-hidden="true">
      <div className={styles.air} data-sky-top="">
        {[1, 2, 3].map((n) => (
          <svg key={n} viewBox="0 0 190 72" className={styles.cloud} focusable="false">
            <linearGradient id={`${id}cloud${n}`} x1="0" y1="0" x2="0" y2="1">
              <stop className={styles.cloudTop} />
              <stop offset="1" className={styles.cloudEnd} />
            </linearGradient>
            <path d={cloud} fill={`url(#${id}cloud${n})`} />
          </svg>
        ))}
      </div>
      {waves.map(({ size, width, height, back, front }) => {
        const key = `${id}${size}`;
        return (
          <svg key={size} data-size={size} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={styles.wave} focusable="false">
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
      })}
    </div>
  );
}
