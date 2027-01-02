import type { ReactNode } from "react";
import type { Detail, Flower, Toy } from "@/domain/animals/altar";
import { type ArtKind, artSrc } from "@/features/health/CareArt";
import styles from "./Altar.module.css";

/**
 * Dibujos del altar (maqueta aprobada). Son ilustraciones: sus colores no
 * cambian con el tema y por eso viven aquí y no en los tokens. Cada adorno se
 * centra en x = 0 y se apoya en y = 0.
 */

const Flame = () => (
  <g className={styles.flame}>
    <path d="M0-34C13-18 12-2 0 0-12-2-13-18 0-34Z" fill="#ff9a1f" />
    <path d="M0-20C6-11 6-3 0-2-6-3-6-11 0-20Z" fill="#ffe9b0" />
  </g>
);

export function Candle({ height, lit }: { height: number; lit: boolean }) {
  return (
    <>
      <rect x="-13" y={-height} width="26" height={height} rx="5" fill="#f7efdc" />
      <rect x="5" y={-height} width="8" height={height} rx="4" fill="#e3d6b8" />
      <path d={`M-13 ${5 - height}q0-5 5-5h16q5 0 5 5v10q-4 7-7 0-4-6-8 2-5 9-11-2Z`} fill="#fffaf0" />
      <path d={`M0 ${-height}v-9`} stroke="#8a8a9a" strokeWidth="3" strokeLinecap="round" />
      {lit ? (
        <g transform={`translate(0 ${-height - 5})`}>
          <g className={styles.flameIn}>
            <Flame />
          </g>
        </g>
      ) : null}
    </>
  );
}

const ring = (count: number, radius: number, size: number, fill: string) =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * 2 * Math.PI + radius / 9;
    return (
      <circle
        key={`${fill}${index}`}
        cx={(Math.cos(angle) * radius).toFixed(1)}
        cy={(Math.sin(angle) * radius).toFixed(1)}
        r={size}
        fill={fill}
      />
    );
  });

const petals = (count: number, length: number, width: number, fill: string) =>
  Array.from({ length: count }, (_, index) => (
    <ellipse key={index} cy={-length} rx={width} ry={length * 0.8} fill={fill} transform={`rotate(${(index * 360) / count})`} />
  ));

export const flowerArt: Record<Flower, ReactNode> = {
  cempasuchil: (
    <>
      {ring(12, 17, 6.5, "#e8780f")}
      {ring(10, 12, 6.5, "#ff9a1f")}
      {ring(7, 6.5, 5.5, "#ffb84a")}
      <circle r="4" fill="#ffd27a" />
    </>
  ),
  margarita: (
    <>
      {petals(10, 13, 5, "#ffffff")}
      <circle r="7" fill="#ffad32" />
    </>
  ),
  girasol: (
    <>
      {petals(14, 14, 4.6, "#ffad32")}
      <circle r="10" fill="#6b3f1d" />
      <circle r="5" fill="#4a2a12" />
    </>
  ),
  violeta: (
    <>
      {petals(5, 11, 8, "#9b86e8")}
      <circle r="5" fill="#ffd27a" />
    </>
  ),
};

const LEAVES = ["translate(6 -34) rotate(-60)", "translate(-2 -30) rotate(-130)", "translate(18 -22) rotate(-10)", "translate(-16 -20) rotate(-172)"];
const BLOOMS = ["-20 -52", "16 -56", "0 -30", "30 -28", "-34 -24", "-2 -78"];

/** Florero con seis flores; `mirror` para el del otro lado. */
export function Bouquet({ flower, mirror = false }: { flower: Flower; mirror?: boolean }) {
  return (
    <g transform={mirror ? "scale(-1 1)" : undefined}>
      {LEAVES.map((place) => (
        <path key={place} d="M0 0C10-14 26-14 34-4 24 6 10 8 0 0Z" fill="#2c8f86" transform={place} />
      ))}
      {BLOOMS.map((place) => (
        <g key={place} transform={`translate(${place})`}>
          {flowerArt[flower]}
        </g>
      ))}
      <path d="M-24-18h48l-7 18h-34Z" fill="#36aaa3" />
      <path d="M-26-22h52v8h-52Z" fill="#4cc0b8" />
    </g>
  );
}

/** Una imagen 3D del altar, centrada y apoyada como los demás adornos. */
const thing = (kind: ArtKind) => <image href={artSrc(kind)} x="-25" y="-49" width="50" height="50" />;

export const toyArt: Record<Toy, ReactNode> = {
  pelota: thing("ball"),
  hueso: thing("bone"),
  estambre: thing("yarn"),
  raton: thing("mouse"),
  cuerda: thing("rope"),
};

/** Cada detalle como se ve en su botón; el papel picado del altar se dibuja aparte (Garland). */
export const detailArt: Record<Detail, ReactNode> = {
  papel_picado: (
    <g stroke="#f7f5f0" strokeWidth="2">
      <path d="M-34-46h68M-30-46h26v26l-6.5-6-6.5 6-6.5-6-6.5 6Z" fill="#ff9a1f" />
      <path d="M4-46h26v26l-6.5-6-6.5 6-6.5-6-6.5 6Z" fill="#9b86e8" />
    </g>
  ),
  plato: thing("food"),
  collar: (
    <>
      <ellipse cy="-20" rx="26" ry="15" fill="none" stroke="#e06a5a" strokeWidth="8" />
      <circle cy="-4" r="8" fill="#ffad32" />
      <circle cy="-4" r="3" fill="#17172b" />
    </>
  ),
};

const FLAG_COLORS = ["#ff9a1f", "#9b86e8", "#36aaa3", "#e06a5a", "#ffb84a"];
const FLAGS = 30;

/** Papel picado colgado de lado a lado; sigue más allá del dibujo para las pantallas anchas, donde además cuelga más arriba. */
export function Garland() {
  return (
    <g className={styles.garland}>
      <path d="M-900 10Q400 60 1700 10" stroke="#f7f5f0" strokeWidth="2.5" fill="none" />
      {Array.from({ length: FLAGS }, (_, index) => {
        const x = 400 + (index - (FLAGS - 1) / 2) * 85;
        // A la altura del hilo, que cuelga más en el centro.
        const along = (x + 900) / 2600;
        return (
          <path
            key={index}
            transform={`translate(${x - 35} ${(10 + 100 * along * (1 - along)).toFixed(1)})`}
            d="M0 0h70v50l-8.75-9-8.75 9-8.75-9-8.75 9-8.75-9-8.75 9-8.75-9-8.75 9Zm35 12 5 9 10 1-7 7 2 10-10-5-10 5 2-10-7-7 10-1Z"
            fillRule="evenodd"
            fill={FLAG_COLORS[index % FLAG_COLORS.length]}
          />
        );
      })}
    </g>
  );
}

const scallops = (path: string, count: number) => path.repeat(count);

/** Las dos mesas con su mantel. */
export function Tables() {
  return (
    <>
      <rect x="250" y="300" width="300" height="74" fill="#5b3fc4" />
      <rect x="238" y="286" width="324" height="20" rx="10" fill="#8c76e2" />
      <path d={`M250 306h300v8${scallops("q-12.5 16-25 0", 12)}Z`} fill="#f7f5f0" />
      {/* Sigue por detrás de la orilla redonda de la hoja. */}
      <rect x="130" y="384" width="540" height="140" fill="#4a32a6" />
      <rect x="116" y="369" width="568" height="20" rx="10" fill="#8c76e2" />
      <path d={`M130 389h540v10${scallops("q-13.5 18-27 0", 20)}Z`} fill="#ffad32" />
    </>
  );
}
