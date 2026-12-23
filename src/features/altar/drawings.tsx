import type { ReactNode } from "react";
import type { Detail, Flower, Toy } from "@/domain/animals/altar";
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
      <path d={`M0 ${-height}v-9`} stroke="#4a4a5e" strokeWidth="3" strokeLinecap="round" />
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

export const toyArt: Record<Toy, ReactNode> = {
  pelota: (
    <>
      <circle cy="-22" r="22" fill="#36aaa3" />
      <path d="M-19-33Q0-20 19-33M-19-11Q0-24 19-11" stroke="#f7f5f0" strokeWidth="4.5" fill="none" strokeLinecap="round" />
    </>
  ),
  hueso: (
    <g transform="translate(0 -14) rotate(-12)" fill="#f7efdc">
      <rect x="-24" y="-6.5" width="48" height="13" />
      <circle cx="-25" cy="-7" r="9" />
      <circle cx="-25" cy="7" r="9" />
      <circle cx="25" cy="-7" r="9" />
      <circle cx="25" cy="7" r="9" />
    </g>
  ),
  estambre: (
    <>
      <circle cy="-21" r="21" fill="#e06a5a" />
      <path
        d="M-17-31Q2-34 13-6M-20-20Q-2-26 3-1M-8-39Q14-32 20-15M-13-5Q-2-24 17-32"
        stroke="#f3a79b"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M16-6Q30 2 40-4" stroke="#e06a5a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </>
  ),
  raton: (
    <>
      <path d="M-24 0Q-26-24 0-24 22-22 28 0Z" fill="#b9b3c9" />
      <circle cx="8" cy="-22" r="8" fill="#cfc9dd" />
      <circle cx="8" cy="-22" r="4" fill="#f3b7b0" />
      <circle cx="18" cy="-9" r="2.6" fill="#17172b" />
      <path d="M-24-3Q-38-2-40-16" stroke="#b9b3c9" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </>
  ),
  cuerda: (
    <>
      <path d="M-24-12Q0-30 24-12" stroke="#5b8fd6" strokeWidth="12" fill="none" strokeLinecap="round" />
      <path d="M-14-20l6 9M-3-25l5 10M9-23l3 10" stroke="#dce9fb" strokeWidth="3" strokeLinecap="round" />
      <circle cx="-25" cy="-10" r="10" fill="#dce9fb" />
      <circle cx="25" cy="-10" r="10" fill="#dce9fb" />
    </>
  ),
};

/** Cada detalle como se ve en su botón; el papel picado del altar se dibuja aparte (Garland). */
export const detailArt: Record<Detail, ReactNode> = {
  papel_picado: (
    <g stroke="#f7f5f0" strokeWidth="2">
      <path d="M-34-46h68M-30-46h26v26l-6.5-6-6.5 6-6.5-6-6.5 6Z" fill="#ff9a1f" />
      <path d="M4-46h26v26l-6.5-6-6.5 6-6.5-6-6.5 6Z" fill="#9b86e8" />
    </g>
  ),
  plato: (
    <>
      <path d="M-30-18Q0-44 30-18Z" fill="#8a5a33" />
      <g fill="#a9713f">
        <circle cx="-10" cy="-26" r="4" />
        <circle cx="4" cy="-30" r="4" />
        <circle cx="14" cy="-23" r="4" />
      </g>
      <path d="M-34-19h68l-9 19h-50Z" fill="#5b8fd6" />
    </>
  ),
  collar: (
    <>
      <ellipse cy="-20" rx="26" ry="15" fill="none" stroke="#e06a5a" strokeWidth="8" />
      <circle cy="-4" r="8" fill="#ffad32" />
      <circle cy="-4" r="3" fill="#17172b" />
    </>
  ),
};

const FLAG_COLORS = ["#ff9a1f", "#9b86e8", "#36aaa3", "#e06a5a", "#ffb84a"];

/** Papel picado colgado de lado a lado; sigue más allá del dibujo para las pantallas anchas. */
export function Garland() {
  return (
    <>
      <path d="M-480 46-400 40Q-200 12 0 22 400 48 800 22 1000 12 1200 40L1280 46" stroke="#f7f5f0" strokeWidth="2.5" fill="none" />
      {Array.from({ length: 20 }, (_, index) => {
        const place = index - 6;
        // Cuelga más en el centro, como el hilo.
        const bend = place < 0 || place > 7 ? 3.5 : Math.abs(place - 3.5);
        return (
          <path
            key={index}
            transform={`translate(${66 + place * 85} ${28 - 3 * bend})`}
            d="M0 0h70v50l-8.75-9-8.75 9-8.75-9-8.75 9-8.75-9-8.75 9-8.75-9-8.75 9Zm35 12 5 9 10 1-7 7 2 10-10-5-10 5 2-10-7-7 10-1ZM10 9a4 4 0 1 0 .1 0M60 9a4 4 0 1 0 .1 0"
            fillRule="evenodd"
            fill={FLAG_COLORS[(index + 2) % FLAG_COLORS.length]}
          />
        );
      })}
    </>
  );
}

const scallops = (path: string, count: number) => path.repeat(count);

/** Las dos mesas con su mantel. */
export function Tables() {
  return (
    <>
      <path d="M250 300h300v70H250Z" fill="#5b3fc4" />
      <path d="M238 288h324v16H238Z" fill="#8c76e2" />
      <path d={`M250 304h300v10${scallops("q-12.5 16-25 0", 12)}Z`} fill="#f7f5f0" />
      <path d="M130 384h540v76H130Z" fill="#4a32a6" />
      <path d="M116 370h568v18H116Z" fill="#8c76e2" />
      <path d={`M130 388h540v12${scallops("q-13.5 18-27 0", 20)}Z`} fill="#ffad32" />
    </>
  );
}
