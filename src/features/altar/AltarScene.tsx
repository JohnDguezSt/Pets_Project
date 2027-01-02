"use client";

import { type CSSProperties, useEffect, useId, useState } from "react";
import { type IconName, IconShape } from "@/design-system/icons";
import { ToastArea, useToast } from "@/design-system/patterns";
import type { AltarDesign } from "@/domain/animals/altar";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { BELOW_CUT } from "@/features/characters/images";
import { getMessages } from "@/i18n";
import styles from "./Altar.module.css";
import { Bouquet, Candle, detailArt, Garland, Tables, toyArt } from "./drawings";

/** Lo que cambia de una mascota a otra en el dibujo. Con varias fotos, el marco las va cambiando. */
export type AltarPet = { name: string; photos: readonly string[]; icon: IconName; /** Su ilustración, si ya se sabe cuál. */ character: string | null };

/** Dónde va cada juguete según cuántos hay: siempre centrados. */
const TOY_PLACES = [[], [400], [355, 445], [310, 400, 490]] as const;
/** El marco: un arco más ancho que alto. */
const ARCH = "M310 275V205Q310 118 400 118T490 205V275Q490 283 482 283H318Q310 283 310 275Z";
/** Cada cuánto cambia la foto. */
const TURN_MS = 6000;
/** Su ilustración, en medidas del dibujo: a la izquierda de las velas y con el corte detrás de la orilla de la hoja. */
const COMPANION = { x: -14, width: 196, sink: 5 };

/**
 * El altar dibujado (maqueta aprobada): su foto en el arco, y las velas,
 * flores, juguetes y detalles elegidos, que se acomodan solos. Con varias
 * fotos, el marco las cambia con un fundido; tocarlo las detiene o las sigue.
 */
export function AltarScene({ design, lit, pet }: { design: AltarDesign; lit: boolean; pet: AltarPet }) {
  const t = getMessages().altar;
  const uid = useId();
  const [turn, setTurn] = useState(0);
  const [paused, setPaused] = useState(false);
  const { toast, notify } = useToast();
  const { photos } = pet;
  const many = photos.length > 1;

  useEffect(() => {
    if (!many || paused) return;
    const timer = setInterval(() => setTurn((current) => current + 1), TURN_MS);
    return () => clearInterval(timer);
  }, [many, paused]);

  const current = many ? turn % photos.length : 0;
  // Solo la que se ve, la que se va y la que sigue: no se descarga toda la galería.
  const near = new Set([current, (current + 1) % photos.length, ...(turn > 0 ? [(turn - 1) % photos.length] : [])]);

  const { candles, flowers, toys, details } = design;
  const label = t.scene(pet.name, [
    ...(candles > 0 ? [t.sceneCandles(candles, lit)] : []),
    ...(flowers ? [t.flowerOptions[flowers].toLowerCase()] : []),
    ...toys.map((toy) => t.toyOptions[toy].toLowerCase()),
    ...details.map((detail) => t.detailOptions[detail].toLowerCase()),
  ]);
  return (
    <div className={styles.scene}>
      <div className={styles.canvas} data-accompanied={pet.character ? "" : undefined}>
        <svg className={styles.drawing} data-lit={(lit && candles > 0) || undefined} viewBox="0 0 800 460" role="img" aria-label={label}>
          <defs>
            <clipPath id={`${uid}arch`}>
              <path d={ARCH} />
            </clipPath>
            <radialGradient id={`${uid}halo`}>
              <stop offset="0" stopColor="#ffd27a" stopOpacity=".85" />
              <stop offset=".22" stopColor="#ffad32" stopOpacity=".42" />
              <stop offset=".55" stopColor="#ff9a1f" stopOpacity=".14" />
              <stop offset="1" stopColor="#ff9a1f" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle className={styles.glow} cx="400" cy="235" r="300" fill={`url(#${uid}halo)`} />
          {details.includes("papel_picado") ? <Garland /> : null}
          <Tables />

          <path d={ARCH} fill="#ffd27a" stroke="#c98a3a" strokeWidth="16" strokeLinejoin="round" />
          {photos.length === 0 ? (
            <g transform="translate(352 160) scale(4)" color="#17172b" fill="none" stroke="#17172b" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
              <IconShape name={pet.icon} />
            </g>
          ) : (
            <g clipPath={`url(#${uid}arch)`}>
              {photos.map((url, index) =>
                near.has(index) ? (
                  <image
                    key={url}
                    href={url}
                    x="305"
                    y="113"
                    width="190"
                    height="175"
                    preserveAspectRatio="xMidYMid slice"
                    className={styles.photo}
                    data-shown={index === current || undefined}
                  />
                ) : null,
              )}
            </g>
          )}

          {flowers ? (
            <>
              <g transform="translate(270 288) scale(.9)">
                <Bouquet flower={flowers} />
              </g>
              <g transform="translate(530 288) scale(.9)">
                <Bouquet flower={flowers} mirror />
              </g>
            </>
          ) : null}

          {/* Cada vela se mueve a su ritmo. */}
          {candlePlaces(candles).map(([x, height], index) => (
            <g key={x} transform={`translate(${x} 370)`} style={{ "--beat": index } as CSSProperties}>
              <circle className={styles.halo} cy={-height - 22} r="96" fill={`url(#${uid}halo)`} />
              <Candle height={height} lit={lit} />
            </g>
          ))}
          {toys.map((toy, index) => (
            <g key={toy} transform={`translate(${TOY_PLACES[toys.length]?.[index] ?? 400} 371) scale(1.25)`}>
              {toyArt[toy]}
            </g>
          ))}

          {details.includes("plato") ? <g transform="translate(272 446) scale(1.45)">{detailArt.plato}</g> : null}
          {details.includes("collar") ? <g transform="translate(528 454)">{detailArt.collar}</g> : null}
        </svg>
        {pet.character ? (
          <span
            key={pet.character}
            className={`${styles.companion} enterCalm`}
            style={{
              insetInlineStart: `${(COMPANION.x / 800) * 100}%`,
              inlineSize: `${(COMPANION.width / 800) * 100}%`,
              insetBlockEnd: `${((-BELOW_CUT * COMPANION.width - COMPANION.sink) / 460) * 100}%`,
            }}
          >
            <CharacterImage character={pet.character} />
          </span>
        ) : null}
        {many ? (
          <button
            type="button"
            className={styles.frameButton}
            aria-label={paused ? t.playPhotos : t.pausePhotos}
            onClick={() => {
              setPaused(!paused);
              notify(paused ? t.photosPlaying : t.photosPaused);
            }}
          />
        ) : null}
      </div>
      <ToastArea toast={toast} />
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
