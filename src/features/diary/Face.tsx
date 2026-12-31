import { useId } from "react";
import type { PetColor } from "@/domain/animals/color";
import { isPetColor } from "@/domain/animals/color";
import { lookOf } from "@/domain/animals/character";
import type { Mood } from "@/domain/diary/diary";
import type { PetLooks } from "@/features/characters/character";

/** Pelo arriba y abajo, hocico, y ojos que se distingan sobre ese pelo. */
type Coat = readonly [top: string, low: string, muzzle: string, eyes: string];
const LIGHT = "#fff";
const DARK = "#2a201d";

const coats: Record<PetColor, Coat> = {
  negro: ["#4a474d", "#29272c", "#8b8489", LIGHT],
  negroblanco: ["#4a474d", "#29272c", "#f3ead9", LIGHT],
  esmoquin: ["#4a474d", "#29272c", "#f3ead9", LIGHT],
  fuego: ["#4a474d", "#29272c", "#dba468", LIGHT],
  tricolor: ["#4a474d", "#29272c", "#f0c48f", LIGHT],
  chocolate: ["#80543d", "#5a3a29", "#c99a73", LIGHT],
  cafe: ["#9a6a48", "#72492f", "#dcb48c", LIGHT],
  miel: ["#e2b276", "#b98549", "#f7e3c4", DARK],
  naranja: ["#eaa65f", "#c67c37", "#fae0bd", DARK],
  naranjablanco: ["#eaa65f", "#c67c37", "#fff3e0", DARK],
  blanco: ["#f8f1e4", "#d6c7ae", "#fffaf0", DARK],
  manchado: ["#f8f1e4", "#a87a57", "#fffaf0", DARK],
  siames: ["#f1e4cd", "#8d7058", "#7a5f4d", DARK],
  atigrado: ["#a89683", "#74634f", "#e4d6c2", LIGHT],
  gris: ["#a4a6ab", "#74767c", "#dcdde0", DARK],
  grisblanco: ["#a4a6ab", "#74767c", "#fbf7ef", DARK],
  amarillo: ["#f3d768", "#cfa836", "#fff2bd", DARK],
  rojo: ["#d4604e", "#a33c2e", "#f4b9a8", LIGHT],
  verde: ["#82b574", "#54864a", "#d3e8c8", DARK],
  azul: ["#74a5d2", "#4576a4", "#cfe2f3", DARK],
  arena: ["#e3c79c", "#b8976a", "#f6ead2", DARK],
  violeta: ["#a18fd0", "#6d5ba3", "#e2daf3", LIGHT],
};

/** Forma y colores de su carita, según la especie, la raza y el color que se conocen. */
export type FaceLook = { shape: "pointed" | "floppy" | "cat" | "round"; color: PetColor };

export function faceOf(pet: PetLooks): FaceLook {
  const color = isPetColor(pet.color) ? pet.color : "cafe";
  if (pet.speciesSlug === "gato") return { shape: "cat", color };
  if (pet.speciesSlug !== "perro") return { shape: "round", color };
  const look = lookOf({ species: pet.speciesSlug, breed: pet.breed, looksLike: pet.looksLike });
  const pointed = look === null || ["paradas", "husky", "pomerania", "xolo"].includes(look);
  return { shape: pointed ? "pointed" : "floppy", color };
}

const EARS = {
  pointed: "M14 42C8 20 10 6 16 4C26 6 38 16 40 26ZM86 42C92 20 90 6 84 4C74 6 62 16 60 26Z",
  // También las de quien las trae paradas, cuando está decaído.
  down: "M16 36C2 40-2 58 6 66C16 64 24 50 26 40ZM84 36C98 40 102 58 94 66C84 64 76 50 74 40Z",
  cat: "M12 46C8 28 9 12 13 7C22 10 36 20 42 27ZM88 46C92 28 91 12 87 7C78 10 64 20 58 27Z",
  catDown: "M12 50C2 40-1 28 1 22C12 20 28 24 38 32ZM88 50C98 40 101 28 99 22C88 20 72 24 62 32Z",
} as const;

const EYES: Record<Mood, string> = {
  usual: "M28 47h.1M72 47h.1",
  lively: "M24 48q6-9 12 0M64 48q6-9 12 0",
  low: "M25 46h12M63 46h12",
  off: "M28 48h.1M72 48h.1",
};
const MOUTHS: Record<Mood, string> = {
  usual: "M40 66Q50 74 60 66",
  lively: "M38 64Q50 82 62 64Z",
  low: "M41 71Q50 64 59 71",
  off: "M39 69q5-6 11 0t11-1",
};

/**
 * Su carita, con los colores de su pelo: dice cómo estuvo sin leer. Dibujo
 * provisional; al llegar las 3D se cambia aquí y en ningún otro lugar.
 */
export function Face({ look: { shape, color }, mood, className }: { look: FaceLook; mood: Mood; className?: string }) {
  const id = useId();
  const [top, low, muzzle, eyes] = coats[color];
  const ears =
    shape === "round" ? null : shape === "cat" ? EARS[mood === "low" ? "catDown" : "cat"] : shape === "floppy" || mood === "low" ? EARS.down : EARS.pointed;
  const mouth = shape === "round" ? eyes : DARK;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.4" stopColor={top} />
        <stop offset="1" stopColor={low} />
      </linearGradient>
      {ears ? <path d={ears} fill={low} /> : null}
      <path d="M50 16C76 16 90 32 90 56S74 94 50 94 10 80 10 56 24 16 50 16Z" fill={`url(#${id})`} />
      {shape === "round" ? null : (
        <path d="M50 26C57 26 56 40 60 48C74 54 76 64 74 72C70 86 60 87 50 87S30 86 26 72C24 64 26 54 40 48C44 40 43 26 50 26Z" fill={muzzle} />
      )}
      <g fill="none" stroke={eyes} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d={EYES[mood]} strokeWidth={mood === "usual" || mood === "off" ? 9 : 4.5} />
        {mood === "off" ? <path d="M20 35l12-5M68 30l12 5" /> : null}
        {shape === "cat" ? <path d="M14 64l-12-2M14 72l-11 4M86 64l12-2M86 72l11 4" stroke={low} strokeWidth="2.5" /> : null}
        <path d={MOUTHS[mood]} stroke={mouth} fill={mood === "lively" ? "#b5564e" : "none"} />
      </g>
      {shape === "round" ? null : <ellipse cx="50" cy="55" rx={shape === "cat" ? 5 : 8} ry={shape === "cat" ? 4 : 6} fill={DARK} />}
    </svg>
  );
}
