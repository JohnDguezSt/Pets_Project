import { Icon } from "@/design-system/icons";
import type { CastMember } from "@/features/characters/cast";
import { CharacterGroup, type Stage } from "@/features/characters/CharacterGroup";
import { Wave, type WaveShape } from "@/features/shell/Wave";
import styles from "./PetsScene.module.css";

/** Medio círculo que descansa en la orilla de abajo. */
const half = (bottom: number) => (x: number, r: number) => `M${x - r} ${bottom}A${r} ${r} 0 0 1 ${x + r} ${bottom}Z`;
const phone = half(124);
const tablet = half(170);
const desktop = half(190);
const alone = half(140);

const family = [
  { size: "phone", width: 176, height: 124, back: phone(42, 42) + phone(136, 40), front: phone(90, 60) },
  { size: "tablet", width: 380, height: 170, back: tablet(70, 70) + tablet(310, 70), front: tablet(190, 100) },
  { size: "desktop", width: 640, height: 190, back: desktop(208, 96) + desktop(464, 96), front: desktop(90, 82) + desktop(336, 116) + desktop(568, 72) },
] as const satisfies readonly WaveShape[];

const first = (["phone", "tablet", "desktop"] as const).map((size) => ({
  size,
  width: 260,
  height: 140,
  back: "",
  front: alone(130, 124),
}));

/** Hasta tres en celular y tableta, y cinco en computadora; terminan antes de la esquina redonda de la barra. */
const stages = [
  { size: "phone", width: 176, height: 124, most: 3, air: 10, end: 12 },
  { size: "tablet", width: 380, height: 170, most: 3, air: 8, end: 28 },
  { size: "desktop", width: 640, height: 190, most: 5, air: 10, end: 32 },
] as const satisfies readonly Stage[];

/**
 * El paisaje de Mis mascotas (maqueta aprobada el 28 dic 2026): los personajes
 * de cada mascota, asomados sobre la barra; si ninguna tiene, una huella. Sin
 * `cast`, mientras cargan, solo guarda el lugar.
 */
export function PetsScene({ of = "family", cast }: { of?: "family" | "first"; cast?: readonly CastMember[] }) {
  if (!cast && of === "family") return <div className={styles.scene} data-of={of} data-waiting="" />;
  return (
    <div key={cast?.map((one) => one.character).join()} className={styles.scene} data-of={of} data-sky="afternoon" aria-hidden="true">
      {cast && cast.length > 0 ? (
        <CharacterGroup cast={cast} stages={stages} />
      ) : (
        <>
          <Wave shapes={of === "first" ? first : family} />
          <Icon name="pawPrintFill" className={styles.paw} />
        </>
      )}
    </div>
  );
}
