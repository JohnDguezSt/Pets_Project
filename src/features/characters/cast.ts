import { characterImages } from "./images";

/** Quien sale en un encabezado: la mascota y su imagen. El primero va al frente. */
export type CastMember = { name: string; character: string };

type Pet = { id: string; name: string; character: string | null };

/**
 * Quiénes salen: al frente la mascota de «lo que sigue» y las demás se turnan
 * cada día. Quien no tiene personaje no sale. `today`: AAAA-MM-DD.
 */
export function castOf(pets: readonly Pet[], today: string, nextId?: string): CastMember[] {
  const ready = pets.flatMap(({ id, name, character }) => (character ? [{ id, name, character }] : []));
  if (ready.length === 0) return [];
  const turn = Math.floor(Date.parse(today) / 86_400_000) % ready.length;
  const turned = [...ready.slice(turn), ...ready.slice(0, turn)];
  return [...turned.filter((pet) => pet.id === nextId), ...turned.filter((pet) => pet.id !== nextId)].map(({ name, character }) => ({ name, character }));
}

const EDGE = 0.03;

/** De izquierda a derecha, con el primero en medio: 4 2 1 3 5. */
export function lineUp<T>(cast: readonly T[]): T[] {
  return cast.reduce<T[]>((line, item, index) => (index % 2 === 1 ? [item, ...line] : [...line, item]), []);
}

export type Placed = CastMember & {
  /** En partes del ancho de la escena. */
  x: number;
  width: number;
  front: boolean;
  /** Quien le hace sombra: el de al lado, hacia el frente. */
  shadeOf: { character: string; x: number; width: number } | null;
};

/** Tamaño según qué tan lejos está del frente. */
const SIZES = [1.18, 1, 0.86] as const;

/**
 * El acomodo aprobado el 28 dic 2026: cada uno ocupa su ancho real y nunca tapa
 * una pata. Se enciman a lo más 5 % en la base y 8 % en orejas o pelo; si no
 * caben, se achica todo el grupo. El resultado va del fondo al frente.
 */
export function arrange(cast: readonly CastMember[], box: { width: number; height: number; end?: number }): Placed[] {
  const line = lineUp(cast).map((member) => ({ member, m: characterImages[member.character]! }));
  if (line.length === 0) return [];
  const front = line.findIndex(({ member }) => member === cast[0]);
  const sizes = line.map((_, index) => SIZES[Math.min(Math.abs(index - front), 2)]!);

  const starts = [0];
  for (let i = 1; i < line.length; i++) {
    const [, headEnd, , baseEnd] = line[i - 1]!.m;
    const [headStart, , baseStart] = line[i]!.m;
    const before = sizes[i - 1]!;
    const here = sizes[i]!;
    const least = Math.min(before, here);
    starts[i] =
      starts[i - 1]! + Math.max(baseEnd * before - baseStart * here - 0.05 * least, headEnd * before - headStart * here - 0.08 * least);
  }
  const left = Math.min(...line.map(({ m }, i) => starts[i]! + Math.min(m[0], m[2]) * sizes[i]!));
  const right = Math.max(...line.map(({ m }, i) => starts[i]! + Math.max(m[1], m[3]) * sizes[i]!));
  const top = Math.max(...line.map(({ m }, i) => m[4] * sizes[i]!));
  // El medio círculo de atrás es un poco más ancho que cada uno: aire a los lados para que no se corte.
  const edge = box.width * EDGE;
  const end = box.end ?? edge;
  const scale = Math.min((box.width - edge - end) / (right - left), box.height / top);
  // Con `end` el grupo se recarga a la derecha y termina antes de la esquina redonda; si no, va al centro.
  const free = box.width - (right - left) * scale;
  const offset = (box.end === undefined ? free / 2 : free - end) - left * scale;

  const spots = line.map(({ member }, i) => ({
    character: member.character,
    x: (offset + starts[i]! * scale) / box.width,
    width: (sizes[i]! * scale) / box.width,
  }));
  return line
    .map((_, i) => i)
    .sort((a, b) => Math.abs(b - front) - Math.abs(a - front))
    .map((i) => ({
      name: line[i]!.member.name,
      ...spots[i]!,
      front: i === front,
      shadeOf: i === front ? null : spots[i < front ? i + 1 : i - 1]!,
    }));
}

