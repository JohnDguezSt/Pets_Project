"use client";

import { Icon } from "@/design-system/icons";
import { MOODS, type Mood } from "@/domain/diary/diary";
import styles from "./Diary.module.css";
import { Face, type FaceLook } from "./Face";
import { moodLabel } from "./mood";

/** Las cuatro caritas. `opens`: además de guardar, abre la ventana. */
export function MoodPicker({
  label,
  face,
  sex,
  value,
  opens = false,
  onPick,
}: {
  label: string;
  face: FaceLook;
  sex: string | null;
  value: Mood | null;
  opens?: boolean;
  onPick: (mood: Mood) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.moods}>
      {MOODS.map((mood) => (
        <button key={mood} type="button" className={styles.mood} aria-pressed={value === mood} aria-haspopup={opens ? "dialog" : undefined} onClick={() => onPick(mood)}>
          <span className={styles.face}>
            <Face look={face} mood={mood} />
            <span className={styles.chosen}>
              <Icon name="check" />
            </span>
          </span>
          {moodLabel(mood, sex)}
        </button>
      ))}
    </div>
  );
}
