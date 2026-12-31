import { useId } from "react";
import type { RoutineKind } from "@/domain/routines/routines";

/** De qué color va cada cosa: no cambia con la combinación, salvo `hill`. */
const tones = {
  cream: ["#fbf1dc", "#dfc59a"],
  tan: ["#e6b678", "#b97f43"],
  wood: ["#5b463c", "#33261f"],
  white: ["#ffffff", "#dcdcd8"],
  green: ["#a9c08a", "#6f8c55"],
  ball: ["#e79a83", "#bd6450"],
  hill: ["color-mix(in srgb, var(--color-hill) 62%, #fff)", "color-mix(in srgb, var(--color-hill) 84%, #1a1a1e)"],
} as const;
const RIM = { fill: "color-mix(in srgb, var(--color-hill) 48%, #fff)" };

type Fill = (tone: keyof typeof tones) => string;

const drawings: Record<RoutineKind, (fill: Fill) => React.ReactNode> = {
  walk: (fill) => (
    <>
      <path d="M44 90C40 74 60 66 52 52" stroke={fill("cream")} strokeWidth="11" strokeLinecap="round" fill="none" />
      <rect x="68" y="42" width="8" height="34" rx="4" fill={fill("wood")} />
      <circle cx="72" cy="28" r="24" fill={fill("green")} />
      <circle cx="58" cy="38" r="13" fill={fill("green")} />
      <rect x="19" y="52" width="6" height="24" rx="3" fill={fill("wood")} />
      <circle cx="22" cy="44" r="15" fill={fill("green")} />
    </>
  ),
  bath: (fill) => (
    <>
      <circle cx="30" cy="27" r="11" fill={fill("white")} />
      <circle cx="47" cy="20" r="14" fill={fill("white")} />
      <circle cx="66" cy="26" r="12" fill={fill("white")} />
      <circle cx="78" cy="10" r="5" fill="#fff" opacity="0.8" />
      <circle cx="24" cy="8" r="4" fill="#fff" opacity="0.8" />
      <rect x="24" y="76" width="9" height="12" rx="4.5" fill={fill("tan")} />
      <rect x="67" y="76" width="9" height="12" rx="4.5" fill={fill("tan")} />
      <path d="M10 38H90C90 66 82 80 68 80H32C18 80 10 66 10 38Z" fill={fill("cream")} />
      <rect x="4" y="32" width="92" height="12" rx="6" fill="#fff" />
    </>
  ),
  brush: (fill) => (
    <g transform="rotate(-38 50 48)">
      <rect x="42" y="50" width="17" height="46" rx="8.5" fill={fill("tan")} />
      <rect x="24" y="8" width="52" height="46" rx="20" fill={fill("hill")} />
      {[35, 45, 55, 65].map((x) => [20, 30, 40].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#fff" opacity="0.9" />))}
    </g>
  ),
  nails: (fill) => (
    <>
      <path d="M22 24l-3-11 9 7ZM43 13l0-11 8 9ZM64 13l6-10 3 12ZM82 28l10-7-3 12Z" fill={fill("wood")} />
      <ellipse cx="25" cy="33" rx="12" ry="15" fill={fill("tan")} />
      <ellipse cx="44" cy="23" rx="12" ry="15" fill={fill("tan")} />
      <ellipse cx="65" cy="24" rx="12" ry="15" fill={fill("tan")} />
      <ellipse cx="82" cy="38" rx="11" ry="14" fill={fill("tan")} />
      <path d="M52 42C74 42 82 64 76 76S60 82 52 82 32 88 27 76 32 42 52 42Z" fill={fill("tan")} />
      <path d="M52 54C64 54 68 64 65 70S57 74 52 74 41 77 38 70 41 54 52 54Z" fill={fill("cream")} />
    </>
  ),
  teeth: (fill) => (
    <g transform="rotate(-40 50 45)">
      <rect x="-4" y="44" width="108" height="13" rx="6.5" fill={fill("hill")} />
      {[64, 72, 80, 88].map((x) => (
        <rect key={x} x={x} y="28" width="7" height="18" rx="3" fill="#fff" />
      ))}
      <path d="M62 30C62 16 74 24 78 18S96 18 97 30Z" fill={fill("cream")} />
    </g>
  ),
  litter: (fill) => (
    <>
      <path d="M14 46C30 24 48 38 60 34S86 34 88 46Z" fill={fill("cream")} />
      <g transform="rotate(28 70 22)">
        <rect x="66" y="-8" width="9" height="30" rx="4.5" fill={fill("tan")} />
        <rect x="58" y="18" width="25" height="22" rx="7" fill={fill("tan")} />
      </g>
      <path d="M8 46H92L86 78C85 82 82 84 78 84H22C18 84 15 82 14 78Z" fill={fill("hill")} />
      <rect x="3" y="40" width="94" height="12" rx="6" style={RIM} />
    </>
  ),
  // Una cubeta con su esponja y espuma.
  home: (fill) => (
    <>
      <path d="M24 40C24 4 76 4 76 40" stroke={fill("wood")} strokeWidth="5" strokeLinecap="round" fill="none" />
      <circle cx="34" cy="32" r="10" fill={fill("white")} />
      <circle cx="50" cy="26" r="13" fill={fill("white")} />
      <circle cx="66" cy="32" r="10" fill={fill("white")} />
      <path d="M16 42H84L77 82C76 86 74 88 70 88H30C26 88 24 86 23 82Z" fill={fill("hill")} />
      <rect x="10" y="36" width="80" height="12" rx="6" style={RIM} />
      <rect x="62" y="66" width="34" height="22" rx="7" fill={fill("tan")} />
      <g fill="#fff" opacity="0.5">
        <circle cx="72" cy="74" r="2.4" />
        <circle cx="82" cy="80" r="2.4" />
        <circle cx="88" cy="73" r="2" />
      </g>
    </>
  ),
  // Una gota sobre su plato de agua.
  water: (fill) => (
    <>
      <path d="M50 0C60 14 68 22 68 33A18 18 0 0 1 32 33C32 22 40 14 50 0Z" fill={fill("hill")} />
      <path d="M41 34a9 9 0 0 0 7 9" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.7" />
      <path d="M10 60H90C90 78 84 88 74 88H26C16 88 10 78 10 60Z" fill={fill("cream")} />
      <ellipse cx="50" cy="60" rx="44" ry="8" fill="#fff" />
      <ellipse cx="50" cy="60" rx="36" ry="5" style={RIM} />
    </>
  ),
  hooves: (fill) => (
    <>
      <path d="M36 0H64L66 34H34Z" fill={fill("tan")} />
      <path d="M30 30C40 24 60 24 70 30L72 42H28Z" fill={fill("cream")} />
      <path d="M28 40H72L88 80C89 85 86 88 82 88H18C14 88 11 85 12 80Z" fill={fill("wood")} />
      <path d="M36 50L28 76" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.2" />
    </>
  ),
  play: (fill) => (
    <>
      <circle cx="50" cy="48" r="38" fill={fill("ball")} />
      <path d="M20 26C40 34 40 64 21 72M80 26C60 34 60 64 79 72" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.85" />
      <circle cx="40" cy="22" r="4.5" fill="#fff" opacity="0.4" />
    </>
  ),
  other: () => <path d="M50 24V72M26 48H74" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />,
};

/** «Otra» ya con nombre: una estrella, porque el «+» es de agregar. */
const star = (fill: Fill) => <path d="M50 6L62 33L91 36L69 56L75 85L50 70L25 85L31 56L9 36L38 33Z" fill={fill("tan")} stroke={fill("tan")} strokeWidth="6" strokeLinejoin="round" />;

/**
 * El dibujo de una rutina (maqueta aprobada el 28 dic 2026). Provisional:
 * cuando llegue su imagen 3D se cambia aquí y en ningún otro lugar.
 */
export function RoutineArt({ kind, named = false, className }: { kind: RoutineKind; /** Ya tiene nombre propio. */ named?: boolean; className?: string }) {
  const id = useId();
  const fill: Fill = (tone) => `url(#${id}${tone})`;
  return (
    <svg viewBox="0 0 100 90" className={className} aria-hidden="true" focusable="false">
      <defs>
        {Object.entries(tones).map(([tone, [from, to]]) => (
          <linearGradient key={tone} id={`${id}${tone}`} x1="0" y1="0" x2="0.5" y2="1">
            <stop style={{ stopColor: from }} />
            <stop offset="1" style={{ stopColor: to }} />
          </linearGradient>
        ))}
      </defs>
      {kind === "other" && named ? star(fill) : drawings[kind](fill)}
    </svg>
  );
}

/** La tina de la ventana, donde se asoman uno o dos. */
export function Tub({ className }: { className?: string }) {
  const id = useId();
  const fill: Fill = (tone) => `url(#${id}${tone})`;
  return (
    <svg viewBox="0 0 328 180" className={className} aria-hidden="true" focusable="false">
      <defs>
        {(["cream", "tan", "white"] as const).map((tone) => (
          <linearGradient key={tone} id={`${id}${tone}`} x1="0" y1="0" x2="0.5" y2="1">
            <stop style={{ stopColor: tones[tone][0] }} />
            <stop offset="1" style={{ stopColor: tones[tone][1] }} />
          </linearGradient>
        ))}
      </defs>
      <rect x="62" y="152" width="22" height="26" rx="10" fill={fill("tan")} />
      <rect x="244" y="152" width="22" height="26" rx="10" fill={fill("tan")} />
      <path d="M18 54H310C310 124 290 162 252 162H76C38 162 18 124 18 54Z" fill={fill("cream")} />
      <rect x="4" y="44" width="320" height="24" rx="12" fill="#fff" />
      {[
        [114, 40, 14],
        [138, 34, 18],
        [166, 38, 17],
        [192, 34, 16],
        [216, 42, 12],
        [154, 20, 9],
        [184, 18, 6],
      ].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill={fill("white")} />
      ))}
    </svg>
  );
}
