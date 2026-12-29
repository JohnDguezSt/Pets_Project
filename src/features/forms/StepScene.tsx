import { Icon, type IconName } from "@/design-system/icons";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { Wave, type WaveShape } from "@/features/shell/Wave";
import styles from "./StepScene.module.css";

const hill = (["phone", "tablet", "desktop"] as const).map((size) => ({
  size,
  width: 150,
  height: 88,
  back: "",
  front: "M0 88A75 75 0 0 1 150 88Z",
})) satisfies readonly WaveShape[];

/**
 * El personaje asomado sobre el primer grupo o, si aún no se sabe, de qué va el
 * paso. `big`: grande y sin colina propia, porque la pantalla ya lleva el cielo de Inicio.
 */
export function StepScene({ icon, character, big = false }: { icon: IconName; character?: string | null; big?: boolean }) {
  return (
    <div className={styles.scene} data-big={big || undefined} data-sky={big ? undefined : "afternoon"} aria-hidden="true">
      {big ? null : <Wave shapes={hill} />}
      {character ? (
        <CharacterImage key={character} character={character} className={styles.character} />
      ) : (
        <span key={icon} className={styles.icon}>
          <Icon name={icon} />
        </span>
      )}
    </div>
  );
}
