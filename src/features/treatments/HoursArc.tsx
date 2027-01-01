"use client";

import { Icon } from "@/design-system/icons";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { useWindowPet } from "@/features/windows/pets";
import styles from "./HoursArc.module.css";

/** De izquierda a derecha, de 0 a 24 horas, en porcentaje del cuadro. */
function place(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const angle = Math.PI * (1 - (hours + minutes / 60) / 24);
  return { insetInlineStart: `${(50 + 39 * Math.cos(angle)).toFixed(1)}%`, insetBlockStart: `${(82 - 58 * Math.sin(angle)).toFixed(1)}%` };
}

const isDay = (time: string) => time >= "06:00" && time < "19:00";

/** El día de la mascota: un sol o una luna en cada hora que le toca. Es un dibujo; las horas se leen y se cambian abajo. */
export function HoursArc({ animalId, times }: { animalId: string; times: readonly string[] }) {
  const pet = useWindowPet(animalId);
  return (
    <div className={styles.arc} data-many={times.length > 6 || undefined} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <path d="M11 82A39 58 0 0 1 89 82" />
      </svg>
      {pet?.character ? <CharacterImage character={pet.character} className={styles.character} /> : <Icon name="pawPrintFill" className={styles.paw} />}
      {times.map((time, index) => (
        <span key={index} className={styles.mark} style={place(time)}>
          <Icon name={isDay(time) ? "sun" : "moon"} />
        </span>
      ))}
    </div>
  );
}
