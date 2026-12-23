import { useId } from "react";
import { type IconName, IconShape } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { Bouquet, Candle, detailArt, Garland, Tables, toyArt } from "./drawings";
import type { AltarDesign } from "@/domain/animals/altar";
import styles from "./Altar.module.css";

/** Lo que cambia de una mascota a otra en el dibujo. */
export type AltarPet = { name: string; photoUrl: string | null; icon: IconName };

/** Dónde va cada juguete según cuántos hay: siempre centrados. */
const TOY_PLACES = [[], [400], [355, 445], [310, 400, 490]] as const;

/**
 * El altar dibujado (maqueta aprobada): su foto en el marco, y las velas,
 * flores, juguetes y detalles elegidos, que se acomodan solos.
 */
export function AltarScene({ design, lit, pet, className }: { design: AltarDesign; lit: boolean; pet: AltarPet; className?: string }) {
  const t = getMessages().altar;
  const frame = useId();
  const { candles, flowers, toys, details } = design;
  const label = t.scene(pet.name, [
    ...(candles > 0 ? [t.sceneCandles(candles, lit)] : []),
    ...(flowers ? [t.flowerOptions[flowers].toLowerCase()] : []),
    ...toys.map((toy) => t.toyOptions[toy].toLowerCase()),
    ...details.map((detail) => t.detailOptions[detail].toLowerCase()),
  ]);
  return (
    <div className={className ? `${styles.scene} ${className}` : styles.scene}>
      <svg className={styles.drawing} data-lit={(lit && candles > 0) || undefined} viewBox="0 0 800 460" preserveAspectRatio="xMidYMax meet" role="img" aria-label={label}>
        <g className={styles.glow}>
          <circle cx="400" cy="235" r="330" fill="#262344" />
          <circle cx="400" cy="235" r="255" fill="#332b50" />
          <circle cx="400" cy="235" r="185" fill="#463656" />
        </g>
        {details.includes("papel_picado") ? <Garland /> : null}
        <Tables />

        <rect x="331" y="124" width="138" height="164" rx="12" fill="#c98a3a" />
        <rect x="339" y="132" width="122" height="148" rx="7" fill="#ffd27a" />
        <rect x="348" y="141" width="104" height="130" rx="4" fill="#cdeeeb" />
        {pet.photoUrl ? (
          <>
            <clipPath id={frame}>
              <rect x="348" y="141" width="104" height="130" rx="4" />
            </clipPath>
            <image href={pet.photoUrl} x="348" y="141" width="104" height="130" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${frame})`} />
          </>
        ) : (
          <g transform="translate(358 164) scale(3.5)" fill="none" stroke="#17172b" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <IconShape name={pet.icon} />
          </g>
        )}

        {flowers ? (
          <>
            <g transform="translate(287 288) scale(.95)">
              <Bouquet flower={flowers} />
            </g>
            <g transform="translate(513 288) scale(.95)">
              <Bouquet flower={flowers} mirror />
            </g>
          </>
        ) : null}

        {candlePlaces(candles).map(([x, height]) => (
          <g key={x} transform={`translate(${x} 370)`}>
            <Candle height={height} lit={lit} />
          </g>
        ))}
        {toys.map((toy, index) => (
          <g key={toy} transform={`translate(${TOY_PLACES[toys.length]?.[index] ?? 400} 371)`}>
            {toyArt[toy]}
          </g>
        ))}

        <rect x="-1200" y="438" width="3200" height="22" fill="#121124" />
        {details.includes("plato") ? <g transform="translate(272 452)">{detailArt.plato}</g> : null}
        {details.includes("collar") ? <g transform="translate(528 452)">{detailArt.collar}</g> : null}
      </svg>
    </div>
  );
}

/** Lugar (x) y altura de cada vela. */
function candlePlaces(candles: AltarDesign["candles"]): [x: number, height: number][] {
  if (candles === 0) return [];
  if (candles === 1) return [[214, 74]];
  const pair: [number, number][] = [
    [200, 82],
    [600, 82],
  ];
  return candles === 2 ? pair : [...pair, [236, 54], [564, 54]];
}
