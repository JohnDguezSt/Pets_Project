import { useId } from "react";
import type { FoodKind } from "@/domain/feeding/feeding";

/** Las bolitas: [x, y, radio]. */
const kibble = [
  [34, 30, 10], [52, 22, 11], [72, 15, 11], [92, 15, 11], [110, 22, 11], [127, 30, 10], [44, 33, 10], [62, 29, 12], [82, 25, 12], [101, 29, 12], [118, 34, 10],
] as const;
/** Zanahoria y chícharo sobre el arroz: [x, y, radio, ¿verde?]. */
const veggies = [
  [38, 29, 7, true], [56, 22, 10, false], [78, 15, 9, true], [98, 18, 10, false], [116, 27, 8, true],
] as const;
/** Trozos de carne: [x, y, giro]. */
const meat = [
  [42, 27, -18], [62, 18, 12], [84, 15, -8], [105, 20, 16], [122, 29, -10], [54, 31, 6], [76, 28, -14], [98, 31, 8],
] as const;

/** De qué color va cada cosa: no cambia con la combinación, salvo el plato. */
const tones = {
  brown: ["#e6b678", "#b97f43"],
  cream: ["#fbf1dc", "#dfc59a"],
  green: ["#a9c08a", "#6f8c55"],
  red: ["#dd8f86", "#b05a55"],
  bowl: ["color-mix(in srgb, var(--color-hill) 62%, #fff)", "color-mix(in srgb, var(--color-hill) 84%, #1a1a1e)"],
} as const;

/**
 * Su plato (maqueta aprobada el 28 dic 2026): cambia según lo que come y, si
 * combina, cada cosa ocupa su parte; sin `kinds`, vacío. Dibujo provisional, hasta que llegue su imagen 3D: todas las
 * pantallas lo toman de aquí. El hueso es de los perros; los demás, huella.
 */
export function Bowl({ kinds, careGroup, className }: { kinds: readonly FoodKind[]; careGroup: string; className?: string }) {
  const id = useId();
  const fill = (tone: keyof typeof tones) => `url(#${id}${tone})`;
  // Lo húmedo cubre todo el plato y lo demás va encima, repartido de izquierda a derecha.
  const pieces = kinds.filter((kind) => kind !== "wet");
  const mixed = kinds.length > 1;
  const parts = pieces.length + (kinds.includes("wet") ? 1 : 0);
  const here = (kind: FoodKind, x: number) => !mixed || Math.min(parts - 1, Math.floor(((x - 24) / 112) * parts)) === pieces.findIndex((one) => one === kind);
  return (
    <svg viewBox="0 0 160 96" className={className} aria-hidden="true" focusable="false">
      <defs>
        {Object.entries(tones).map(([tone, [from, to]]) => (
          <linearGradient key={tone} id={`${id}${tone}`} x1="0" y1="0" x2="0.6" y2="1">
            <stop style={{ stopColor: from }} />
            <stop offset="1" style={{ stopColor: to }} />
          </linearGradient>
        ))}
      </defs>
      <ellipse cx="80" cy="91" rx="62" ry="5" fill="#1a1a1e" opacity="0.16" />
      {kinds.includes("homemade") ? <path d="M24 36C34 8 126 8 136 36Z" fill={fill("cream")} /> : null}
      {kinds.includes("wet") ? (
        <>
          <path d="M26 36C30 12 60 20 72 12S122 10 134 36Z" fill={fill("brown")} />
          <path d="M52 24C66 18 84 26 104 20" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.35" />
        </>
      ) : null}
      {kinds.includes("raw") ? (
        <>
          {mixed ? null : <path d="M30 36C36 14 124 12 132 36Z" fill={fill("red")} />}
          {meat
            .filter(([x]) => here("raw", x))
            .map(([x, y, turn]) => (
              <g key={x} transform={`rotate(${turn} ${x} ${y})`}>
                <rect x={x - 12} y={y - 9} width="24" height="19" rx="7" fill={fill("red")} />
                <path d={`M${x - 6} ${y - 3}q6 4 12 0`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.5" />
              </g>
            ))}
          {mixed ? null : (
            <g fill={fill("green")}>
              <circle cx="72" cy="11" r="6" />
              <circle cx="112" cy="16" r="5.5" />
            </g>
          )}
        </>
      ) : null}
      {(["kibble", "other"] as const).map((kind) =>
        kinds.includes(kind)
          ? kibble
              .filter(([x]) => here(kind, x))
              .map(([x, y, r]) => (
                <g key={`${kind}${x}`}>
                  <circle cx={x} cy={y} r={r} fill={fill(kind === "other" ? "green" : "brown")} />
                  <circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.22} fill="#fff" opacity="0.35" />
                </g>
              ))
          : null,
      )}
      {kinds.includes("homemade")
        ? veggies
            .filter(([x]) => here("homemade", x))
            .map(([x, y, r, green]) => <circle key={x} cx={x} cy={y} r={r} fill={green ? fill("green") : "#e08a4a"} />)
        : null}
      <path d="M14 40H146C146 68 138 88 124 90H36C22 88 14 68 14 40Z" fill={fill("bowl")} />
      <rect x="6" y="32" width="148" height="15" rx="7.5" style={{ fill: "color-mix(in srgb, var(--color-hill) 48%, #fff)" }} />
      <g fill="#fff" opacity="0.88">
        {careGroup === "perros" ? (
          <>
            <rect x="64" y="63" width="32" height="10" rx="4" />
            <circle cx="63" cy="63" r="6.5" />
            <circle cx="63" cy="73" r="6.5" />
            <circle cx="97" cy="63" r="6.5" />
            <circle cx="97" cy="73" r="6.5" />
          </>
        ) : (
          <>
            <ellipse cx="80" cy="75" rx="9.5" ry="7.5" />
            <circle cx="67" cy="66" r="4" />
            <circle cx="76" cy="60" r="4.2" />
            <circle cx="86" cy="60" r="4.2" />
            <circle cx="94" cy="67" r="4" />
          </>
        )}
      </g>
    </svg>
  );
}
