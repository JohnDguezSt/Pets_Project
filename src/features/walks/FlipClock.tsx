"use client";

import { useState } from "react";
import { clockText } from "@/domain/walks/walks";
import styles from "./FlipClock.module.css";

/** Reloj de hojas: una por horas (si ya hay), minutos y segundos; cada cambio voltea la suya. */
export function FlipClock({ seconds }: { seconds: number }) {
  const hours = Math.floor(seconds / 3600);
  return (
    <div role="timer" className={styles.clock} data-long={hours > 0 || undefined}>
      <span className="visuallyHidden">{clockText(seconds)}</span>
      {hours > 0 ? <Leaf key="hours" value={hours} /> : null}
      <Leaf key="minutes" value={Math.floor(seconds / 60) % 60} />
      <Leaf key="seconds" value={seconds % 60} />
    </div>
  );
}

/** La hoja de arriba cae y deja ver la siguiente; los números los pone CSS, para que solo se lean una vez. */
function Leaf({ value }: { value: number }) {
  const [turn, setTurn] = useState({ now: value, before: value });
  if (value !== turn.now) setTurn({ now: value, before: turn.now });
  const now = String(turn.now).padStart(2, "0");
  const before = String(turn.before).padStart(2, "0");
  return (
    <span className={styles.leaf} data-leaf={now} aria-hidden="true">
      <span className={styles.half} data-digits={now} />
      <span className={styles.half} data-digits={before} data-lower="" />
      {now === before ? null : (
        <span key={now} className={styles.turning}>
          <span className={styles.half} data-digits={before} />
          <span className={styles.half} data-digits={now} data-lower="" />
        </span>
      )}
    </span>
  );
}
