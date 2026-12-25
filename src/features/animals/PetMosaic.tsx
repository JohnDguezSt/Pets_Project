import type { CSSProperties } from "react";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import type { AnimalListItem } from "@/server/animals";
import { bigTiles, WIDE_COLUMNS, wideFillers } from "./mosaic";
import type { PetNotices } from "./pet-notices";
import { PetCard } from "./PetCard";
import { AddPet, MemoriesCard } from "./PetFillers";
import styles from "./PetMosaic.module.css";

export type PetsShown = {
  animals: readonly AnimalListItem[];
  /** Edad ya escrita, por mascota; null si no se sabe. */
  ages: Readonly<Record<string, string | null>>;
  notices: PetNotices;
  /** Cuántas hay en Recuerdos. */
  past: number;
  /** Con una búsqueda se ven solo las que coinciden, sin fotos grandes ni huecos. */
  searching?: boolean;
};

/** Tamaño de los dos huecos para cada cantidad de columnas; el CSS usa la que toca. */
function fillerSizes(count: number): CSSProperties {
  return Object.fromEntries(
    WIDE_COLUMNS.flatMap((columns) => {
      const { add, memories } = wideFillers(count, columns);
      return [
        [`--add-span-${columns}`, add.span],
        [`--add-tall-${columns}`, Number(add.tall)],
        [`--memories-span-${columns}`, memories.span],
        [`--memories-tall-${columns}`, Number(memories.tall)],
      ];
    }),
  );
}

/** Mis mascotas en mosaico: dos columnas en celular; en pantallas anchas, la primera en grande y sin huecos. */
export function PetMosaic({ animals, ages, notices, past, searching = false }: PetsShown) {
  const big = searching ? 0 : bigTiles(animals.length);
  return (
    <div className={styles.frame}>
      <ul
        role="list"
        aria-label={getMessages().myPets.listLabel}
        className={`${styles.grid} enterList`}
        data-searching={searching || undefined}
        style={fillerSizes(animals.length)}
      >
        {animals.map((animal, i) => (
          <li key={animal.id} className={styles.tile} data-big={i < big || undefined}>
            <PetCard
              animal={animal}
              age={ages[animal.id] ?? null}
              notice={notices[animal.id]}
              big={i < big}
              photoSizes={`(width >= 43.75rem) ${i < big ? "50vw" : "25vw"}, 50vw`}
            />
          </li>
        ))}
        {searching ? null : (
          <>
            <li className={styles.filler} data-filler="add" data-even={animals.length % 2 === 0 || undefined}>
              <AddPet />
            </li>
            <li className={styles.filler} data-filler="memories">
              <MemoriesCard count={past} />
            </li>
          </>
        )}
      </ul>
    </div>
  );
}

/** El mosaico mientras llegan los datos (aún no se sabe cuántas mascotas hay). */
export function PetMosaicSkeleton() {
  return (
    <div className={styles.frame}>
      <div className={styles.grid}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={styles.tile}>
            <Skeleton className={styles.skeleton} />
          </div>
        ))}
      </div>
    </div>
  );
}
