import { Icon } from "@/design-system/icons";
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

/**
 * El paisaje de Mis mascotas (maqueta aprobada el 28 dic 2026): medios círculos
 * apoyados en lo que sigue. Aquí posarán los personajes 3D de cada mascota;
 * mientras llegan, una huella.
 */
export function PetsScene({ of = "family" }: { of?: "family" | "first" }) {
  return (
    <div className={styles.scene} data-of={of} data-sky="afternoon" aria-hidden="true">
      <Wave shapes={of === "first" ? first : family} />
      <Icon name="pawPrintFill" className={styles.paw} />
    </div>
  );
}
