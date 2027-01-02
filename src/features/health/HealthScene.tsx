import type { ReactNode } from "react";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import type { DiaryPet } from "@/features/diary/DiaryScene";
import { Face } from "@/features/diary/Face";
import { type ArtKind, artSrc } from "./CareArt";
import styles from "./HealthScene.module.css";

/** Sobre el cielo: una línea de lo que hay y su personaje con su objeto, asomados detrás de la hoja. */
export function HealthScene({ pet, art, children }: { pet: DiaryPet; art: ArtKind; children: ReactNode }) {
  return (
    <div className={styles.scene}>
      <p className={styles.text}>{children}</p>
      <div className={styles.pet} aria-hidden="true" data-face={pet.character ? undefined : ""}>
        {pet.character ? <CharacterImage character={pet.character} /> : <Face look={pet.face} mood="usual" />}
      </div>
      {/* Ya viene en WebP y a su medida. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={artSrc(art)} alt="" width={320} height={320} className={styles.art} />
    </div>
  );
}

/** El título completo: su final se ve solo donde cabe, pero siempre se lee. */
export function LongTitle({ short, rest }: { short: string; rest: string }) {
  return (
    <>
      {short}
      <span className={styles.rest}>{rest}</span>
    </>
  );
}
