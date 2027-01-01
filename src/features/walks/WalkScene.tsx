import type { ReactNode } from "react";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import type { DiaryPet } from "@/features/diary/DiaryScene";
import { Face } from "@/features/diary/Face";
import { HomeSky } from "@/features/home/HomeSky";
import { Wave, type WaveShape } from "@/features/shell/Wave";
import styles from "./WalkScene.module.css";

const WIDE = 360;
const DEEP = 420;
const back = `M0 52C60 6 130 14 200 42S310 70 360 28V${DEEP}H0Z`;
const front = `M0 86C70 60 140 64 214 73S320 84 360 70V${DEEP}H0Z`;
/** La misma loma en dos capas, para que los árboles y quienes pasean queden entre ellas. */
const layer = (part: { back: string; front: string }): WaveShape[] => (["phone", "tablet", "desktop"] as const).map((size) => ({ size, width: WIDE, height: DEEP, ...part }));
const farHill = layer({ back, front: "" });
const nearHill = layer({ back: "", front });

/** [x, y, tamaño, puntiagudo] en una hilera de 360 que se repite. */
type Tree = readonly [number, number, number, boolean];
const farTrees: readonly Tree[] = [
  [14, 8, 1.2, false], [46, 2, 1.25, true], [74, 20, 1, false], [112, 16, 1.1, true], [150, 10, 1.2, false], [186, 24, 1, true],
  [214, 14, 1.15, false], [252, 10, 1.3, true], [288, 20, 1.1, false], [322, 4, 1.3, true], [346, 18, 1, false],
];
const nearTrees: readonly Tree[] = [
  [22, 6, 1.9, false], [92, 24, 1.6, true], [176, 16, 1.8, false], [248, 20, 1.7, true], [330, 2, 2, false],
];

function shape([x, y, k, pointed]: Tree, shift: number) {
  const at = `translate(${x + shift} ${y}) scale(${k})`;
  return pointed ? (
    <g key={at} transform={at}>
      <path d="M0 0c3 0 17 30 17 36s-7 7-17 7-17-1-17-7 14-36 17-36Z" />
      <rect x="-2.5" y="40" width="5" height="90" rx="2" />
    </g>
  ) : (
    <g key={at} transform={at}>
      <ellipse cy="19" rx="16" ry="19" />
      <circle cx="13" cy="28" r="10" />
      <rect x="-2.5" y="32" width="5" height="98" rx="2" />
    </g>
  );
}

/** Dos veces la misma hilera: al recorrer una, vuelve a empezar sin que se note. */
function Trees({ trees, near = false }: { trees: readonly Tree[]; near?: boolean }) {
  return (
    <svg viewBox={`0 0 ${2 * WIDE} 130`} className={styles.trees} data-near={near || undefined} focusable="false">
      {[0, WIDE].flatMap((shift) => trees.map((tree) => shape(tree, shift)))}
    </svg>
  );
}

/** Cuántos caben. */
const MOST = 3;

/**
 * El paisaje del paseo (maqueta aprobada el 28 dic 2026): el cielo de la hora, dos
 * hileras tenues de árboles que pasan despacio, y quienes van, asomados tras la loma.
 * `step` acomoda la altura de la loma; `walking`, si avanzan.
 */
export function WalkScene({ pets, going, step, walking }: { pets: readonly DiaryPet[]; /** Las que van; las demás se van animadas. */ going: readonly string[]; step: string; walking: boolean }): ReactNode {
  const shown = going.slice(0, MOST);
  return (
    <div className={styles.scene} data-step={step} data-walking={walking || undefined} data-count={shown.length} aria-hidden="true">
      <HomeSky
        place="walk"
        land={
          <div className={styles.land}>
            <Trees trees={farTrees} />
            <div className={styles.hill}>
              <Wave shapes={farHill} />
            </div>
            <Trees trees={nearTrees} near />
            <div className={styles.group}>
              {pets.map((pet) => (
                <span key={pet.id} className={styles.walker} hidden={!shown.includes(pet.id)}>
                  <span className={styles.body}>{pet.character ? <CharacterImage character={pet.character} /> : <Face look={pet.face} mood="usual" className={styles.face} />}</span>
                </span>
              ))}
            </div>
            <div className={styles.hill}>
              <Wave shapes={nearHill} />
            </div>
          </div>
        }
      />
      <div className={styles.shade} />
    </div>
  );
}
