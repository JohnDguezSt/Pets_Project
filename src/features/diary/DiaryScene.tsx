import { type ReactNode, ViewTransition } from "react";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { Wave, type WaveShape } from "@/features/shell/Wave";
import styles from "./DiaryScene.module.css";
import { Face, type FaceLook } from "./Face";

/** Con su personaje o, si su especie aún no tiene, su carita. */
export type DiaryPet = { id: string; name: string; sex: string | null; careGroup: string; character: string | null; face: FaceLook };

const low = {
  width: 360,
  height: 200,
  back: "M0 96C60 52 130 60 200 88S310 116 360 76V200H0Z",
  front: "M0 142C70 104 140 114 214 132S320 154 360 122V200H0Z",
} as const;
const tall = {
  width: 340,
  height: 560,
  back: "M0 330C60 284 130 292 200 320S300 348 340 306V560H0Z",
  front: "M0 420C70 380 140 390 214 408S310 430 340 398V560H0Z",
} as const;
const shapes = {
  low: [
    { size: "phone", ...low },
    { size: "tablet", ...low },
    { size: "desktop", ...low },
  ],
  /** En la ventana chica va arriba, con el título sobre el cielo. */
  top: [
    { size: "phone", ...low },
    { size: "tablet", ...low },
    { size: "desktop", ...low },
  ],
  /** En la ventana ancha va a un lado, de arriba a abajo. */
  side: [
    { size: "phone", ...low },
    { size: "tablet", ...tall },
    { size: "desktop", ...tall },
  ],
} as const satisfies Record<string, readonly WaveShape[]>;

/** Un pedazo del cielo y la colina de Inicio, con su mascota al frente y, delante de ella, lo que se le ponga (su plato). */
export function DiaryScene({
  pet,
  friend = null,
  shape = "low",
  bath = false,
  beside = false,
  className,
  children,
}: {
  /** null: el paisaje solo, mientras se sabe cuál es o si no hay ninguna. */
  pet: DiaryPet | null;
  /** Otra que la acompaña, a su lado. */
  friend?: DiaryPet | null;
  shape?: keyof typeof shapes;
  /** Está en la tina. */
  bath?: boolean;
  /** Se hace a un lado, para lo que lleva junto. */
  beside?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={className ? `${styles.scene} ${className}` : styles.scene} data-shape={shape} data-bath={bath || undefined} data-pair={friend ? "" : undefined} data-beside={beside || undefined} aria-hidden="true">
      <span className={`${styles.light} grain`} />
      <div className={styles.hills}>
        <Wave shapes={shapes[shape]} />
      </div>
      {pet ? <Someone pet={pet} /> : null}
      {friend ? (
        <ViewTransition key={friend.id} exit="rowOut" default="none">
          <Someone pet={friend} />
        </ViewTransition>
      ) : null}
      {children}
    </div>
  );
}

function Someone({ pet }: { pet: DiaryPet }) {
  return pet.character ? (
    <span key={pet.character} className={styles.character}>
      <CharacterImage character={pet.character} />
    </span>
  ) : (
    <Face look={pet.face} mood="usual" className={styles.face} />
  );
}
