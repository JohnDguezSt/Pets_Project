import type { CSSProperties } from "react";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import type { AnimalListItem } from "@/server/animals";
import { narrowMosaic, type Tile, wideMosaic } from "./mosaic";
import { PetCard } from "./PetCard";
import styles from "./PetMosaic.module.css";

const area = ({ column, row, columns, rows }: Tile) => `${row} / ${column} / span ${rows} / span ${columns}`;

/** Lugar de cada tarjeta en móvil y en pantallas anchas, y el ancho que ocupa su foto (cuadrada). */
function places(count: number) {
  const narrow = narrowMosaic(count);
  return wideMosaic(count).map((wide, i) => ({
    style: { "--tile-narrow": area(narrow[i]!), "--tile-wide": area(wide) } as CSSProperties,
    photoSizes: `(width >= 48rem) ${wide.rows === 2 ? "50vw" : "25vw"}, ${narrow[i]!.columns === 2 ? "100vw" : narrow[i]!.rows === 2 ? "85vw" : "50vw"}`,
  }));
}

/**
 * Mis mascotas en mosaico: una o dos ocupan media pantalla cada una; con tres
 * o más, cuadrícula sin huecos. `ageOf` da la edad ya escrita, o null.
 */
export function PetMosaic({ animals, ageOf }: { animals: AnimalListItem[]; ageOf: (animal: AnimalListItem) => string | null }) {
  const tiles = places(animals.length);
  return (
    <ul
      role="list"
      aria-label={getMessages().myPets.listLabel}
      className={`${styles.grid} enterList`}
      data-halves={animals.length <= 2 || undefined}
    >
      {animals.map((animal, i) => (
        <li key={animal.id} className={styles.tile} style={tiles[i]!.style}>
          <PetCard animal={animal} age={ageOf(animal)} photoSizes={tiles[i]!.photoSizes} />
        </li>
      ))}
    </ul>
  );
}

const skeletonWidths = [
  ["45%", "25%"],
  ["70%", "40%"],
  ["60%", "45%"],
  ["55%", "45%"],
  ["65%", "30%"],
] as const;

/** El mosaico mientras llegan los datos (aún no se sabe cuántas mascotas hay). */
export function PetMosaicSkeleton() {
  const tiles = places(skeletonWidths.length);
  return (
    <div className={styles.grid}>
      {skeletonWidths.map(([name, meta], i) => (
        <div key={i} className={styles.tile} style={tiles[i]!.style}>
          <Skeleton className={styles.skeletonPhoto} />
          <span className={styles.skeletonBar}>
            <Skeleton shape="line" onCard width={name} />
            <Skeleton shape="line" onCard width={meta} className={styles.skeletonMeta} />
          </span>
        </div>
      ))}
    </div>
  );
}
