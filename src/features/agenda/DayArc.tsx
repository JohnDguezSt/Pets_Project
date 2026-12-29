import { Icon } from "@/design-system/icons";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { Wave, type WaveShape } from "@/features/shell/Wave";
import styles from "./DayArc.module.css";

/** Un cuidado de hoy: su hora «HH:MM» y si es «lo que sigue». */
export type DayMark = { time: string; next: boolean };

const hill = (["phone", "tablet", "desktop"] as const).map((size) => ({
  size,
  width: 204,
  height: 116,
  back: "",
  front: "M20 116A82 82 0 0 1 184 116Z",
})) satisfies readonly WaveShape[];

/** De izquierda a derecha, de 0 a 24 horas. */
function place(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const angle = Math.PI * (1 - (hours + minutes / 60) / 24);
  return { cx: (102 + 93 * Math.cos(angle)).toFixed(1), cy: (116 - 93 * Math.sin(angle)).toFixed(1) };
}

/**
 * El día de hoy en la Agenda (maqueta aprobada el 28 dic 2026): un arco con un
 * punto por cuidado, según su hora; el del acento es «lo que sigue». Aquí se
 * asoma el personaje de esa mascota; si no tiene, una huella. Sin `character`,
 * mientras carga, solo el arco.
 */
export function DayArc({ marks = [], character }: { marks?: readonly DayMark[]; character?: string | null }) {
  return (
    <div className={styles.arc} data-sky="afternoon" aria-hidden="true">
      <Wave shapes={hill} />
      {character ? <CharacterImage key={character} character={character} className={styles.character} /> : null}
      <svg viewBox="0 0 204 116" className={styles.day} focusable="false">
        <path d="M9 116A93 93 0 0 1 195 116" className={styles.line} />
        {/* El del acento, encima */}
        {[...marks]
          .sort((a, b) => Number(a.next) - Number(b.next))
          .map(({ time, next }, index) => (
            <circle key={index} {...place(time)} className={styles.mark} data-next={next || undefined} />
          ))}
      </svg>
      {character === null ? <Icon name="pawPrintFill" className={styles.paw} /> : null}
    </div>
  );
}
