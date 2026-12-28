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

const cloudCount = 4;

/** Estrellas en dos grupos, que titilan a destiempo: [x, y, radio] en un cielo de 1440 × 400. */
const stars = [
  [
    [936, 294, 2], [935, 268, 1.2], [388, 270, 2], [1299, 103, 1], [924, 163, 1.2], [195, 283, 1], [1229, 210, 2], [1349, 88, 1],
    [1092, 40, 1], [83, 105, 1.2], [1238, 23, 2], [678, 233, 1.2], [1073, 127, 1.5], [1033, 10, 1], [946, 150, 2], [1138, 50, 1.5],
    [655, 125, 1.5], [70, 43, 1], [830, 63, 1.5], [801, 42, 1], [1412, 8, 1.2], [439, 34, 2], [778, 211, 2], [159, 297, 1.2],
    [1392, 146, 1.5], [188, 167, 1.5], [41, 217, 1], [285, 134, 1], [32, 38, 2], [1007, 98, 1.2], [926, 268, 1.2], [278, 222, 2],
    [248, 210, 2], [445, 8, 1.5], [1223, 163, 1], [441, 103, 2], [1242, 59, 1], [309, 117, 2], [538, 12, 1.5], [616, 205, 1],
  ],
  [
    [162, 54, 1.2], [1203, 132, 1], [1241, 196, 1.5], [1284, 240, 1.2], [1212, 255, 1.2], [800, 101, 1.2], [646, 124, 1.2], [398, 89, 1.2],
    [1416, 206, 2], [1246, 48, 2], [107, 61, 1], [89, 270, 1.5], [498, 208, 1.5], [871, 259, 1.5], [1075, 97, 1], [268, 124, 2],
    [1155, 45, 1.5], [444, 112, 1], [151, 145, 2], [922, 135, 1], [105, 98, 1.5], [765, 279, 1.2], [198, 193, 1.2], [932, 177, 1.2],
    [1218, 25, 1], [982, 191, 1.5], [78, 18, 1], [997, 42, 1.5], [663, 77, 1], [164, 239, 1.5], [101, 74, 1.5], [730, 51, 2],
  ],
] as const;

/**
 * El cielo y la colina de Inicio (28 dic 2026): el color de la onda llega hasta
 * arriba, con el tono y la escena de la hora (sol que sale, sol bajo con aves, luna
 * con estrellas) y nubes que cruzan muy despacio de orilla a orilla. `at` fija la hora en el catálogo.
 */
export function HomeSky({ at }: { at?: Sky }) {
  const id = useId();
  return (
    <div className={styles.sky} data-sky={at} aria-hidden="true">
      <div className={styles.air} data-sky-top="">
        <svg viewBox="0 0 1440 400" preserveAspectRatio="xMidYMin slice" className={styles.stars} focusable="false">
          {stars.map((group, index) => (
            <g key={index} className={styles.twinkle}>
              {group.map(([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
              ))}
            </g>
          ))}
        </svg>
        <span className={`${styles.light} ${styles.sunrise}`}>
          <span className={`${styles.disc} grain`} />
        </span>
        <span className={`${styles.light} ${styles.sunset}`}>
          <span className={`${styles.disc} grain`} />
        </span>
        <span className={`${styles.light} ${styles.moon}`}>
          <span className={`${styles.disc} grain`} />
        </span>
        {Array.from({ length: cloudCount }, (_, n) => (
          <svg key={n} viewBox="0 0 190 72" data-lane={n + 1} className={styles.cloud} focusable="false">
            <linearGradient id={`${id}cloud${n}`} x1="0" y1="0" x2="0" y2="1">
              <stop className={styles.cloudTop} />
              <stop offset="1" className={styles.cloudEnd} />
            </linearGradient>
            <path d={cloud} fill={`url(#${id}cloud${n})`} />
          </svg>
        ))}
        <svg viewBox="0 0 84 40" className={styles.birds} focusable="false">
          <path d="M4 20q8-9 14 0q6-9 14 0M36 8q6-7 11 0q5-7 11 0M56 30q5-6 9 0q4-6 9 0" />
        </svg>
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
