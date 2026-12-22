/** Lugar de una tarjeta en la cuadrícula (empieza en 1). */
export type Tile = { column: number; row: number; columns: number; rows: number };

const BIG = { columns: 2, rows: 2 };
const TALL = { columns: 1, rows: 2 };
const SMALL = { columns: 1, rows: 1 };

/**
 * Franjas de 4 columnas × 2 filas que se llenan por completo con 3 a 6
 * mascotas. No hay tarjetas apaisadas: las fotos son cuadradas y se cortarían.
 */
const BANDS: Record<number, (typeof BIG)[]> = {
  3: [BIG, TALL, TALL],
  4: [BIG, TALL, SMALL, SMALL],
  5: [BIG, SMALL, SMALL, SMALL, SMALL],
  6: [TALL, SMALL, SMALL, TALL, SMALL, SMALL],
};

/** Mosaico de 4 columnas (tableta y escritorio): sin huecos con cualquier cantidad. */
export function wideMosaic(count: number): Tile[] {
  // Una o dos mascotas: media pantalla cada una.
  if (count <= 2) return Array.from({ length: count }, (_, i) => ({ column: 1 + i * 2, row: 1, ...BIG }));

  const bands = Math.ceil(count / 6);
  return Array.from({ length: bands }, (_, band) => {
    const size = Math.floor(count / bands) + (band < count % bands ? 1 : 0);
    const top = 1 + band * 2;
    let column = 1;
    let half = false; // la columna actual ya tiene una tarjeta chica arriba
    const tiles = BANDS[size]!.map((shape) => {
      const tile = { column, row: half ? top + 1 : top, ...shape };
      if (shape === SMALL) half = !half;
      if (!half) column += shape.columns;
      // Las franjas pares van en espejo, para que la grande no quede siempre a la izquierda.
      return band % 2 ? { ...tile, column: 6 - tile.column - shape.columns } : tile;
    });
    // De izquierda a derecha, para que el orden de lectura y del teclado siga lo que se ve.
    return tiles.sort((a, b) => a.column - b.column || a.row - b.row);
  }).flat();
}

/** Mosaico de 2 columnas (móvil): dos mascotas lado a lado; con más, bloques de tres (una alta y dos chicas) o pares. */
export function narrowMosaic(count: number): Tile[] {
  if (count === 1) return [{ column: 1, row: 1, ...BIG }];
  if (count === 2) return [1, 2].map((column) => ({ column, row: 1, ...TALL }));

  const tiles: Tile[] = [];
  let row = 1;
  let tallColumn = 1;
  while (tiles.length < count) {
    const left = count - tiles.length;
    if (left === 2 || left === 4) {
      tiles.push({ column: 1, row, ...SMALL }, { column: 2, row, ...SMALL });
      row += 1;
    } else {
      const other = 3 - tallColumn;
      const top = [{ column: tallColumn, row, ...TALL }, { column: other, row, ...SMALL }];
      tiles.push(...top.sort((a, b) => a.column - b.column), { column: other, row: row + 1, ...SMALL });
      row += 2;
      tallColumn = other;
    }
  }
  return tiles;
}
