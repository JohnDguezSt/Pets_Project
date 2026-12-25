/**
 * Cómo se llena el mosaico de Mis mascotas en pantallas anchas (maqueta
 * aprobada el 25 dic 2026): la primera foto ocupa 2 × 2 (con dos mascotas, las
 * dos) y lo que falta para cerrar la cuadrícula lo ocupan «Registrar mascota»
 * y «Recuerdos». En celular son dos columnas y no hace falta calcular nada.
 */

/** Columnas posibles; cuál toca según el ancho lo decide el CSS. */
export const WIDE_COLUMNS = [4, 5, 6, 7, 8] as const;

/** Columnas que ocupa y si es tan alta como una foto (si no, es una banda baja). */
export type Filler = { span: number; tall: boolean };

export const bigTiles = (count: number) => (count === 2 ? 2 : 1);

export function wideFillers(count: number, columns: number): { add: Filler; memories: Filler } {
  const big = bigTiles(count);
  const side = columns - 2 * big;
  const small = count - big;
  const holes: number[] = [];
  if (small < 2 * side) {
    // Huecos junto a la foto grande: los de su primera fila y los de la segunda.
    holes.push(side - small, side - Math.max(0, small - side));
  } else {
    const last = (small - 2 * side) % columns;
    if (last > 0) holes.push(columns - last);
  }
  const [first = 0, second = 0] = holes.filter((size) => size > 0);
  if (second > 0) return { add: { span: first, tall: true }, memories: { span: second, tall: true } };
  if (first > 1) return { add: { span: Math.ceil(first / 2), tall: true }, memories: { span: Math.floor(first / 2), tall: true } };
  if (first === 1) return { add: { span: 1, tall: true }, memories: { span: columns, tall: false } };
  return { add: { span: Math.ceil(columns / 2), tall: false }, memories: { span: Math.floor(columns / 2), tall: false } };
}
