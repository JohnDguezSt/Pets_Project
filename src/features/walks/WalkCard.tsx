"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/design-system/icons";
import { clockText } from "@/domain/walks/walks";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { Face } from "@/features/diary/Face";
import { getMessages } from "@/i18n";
import { resumeWindow, togglePause, useWalk, useWalkSeconds } from "./store";
import styles from "./WalkCard.module.css";

const t = getMessages().walks;
const FACES = 2;

/**
 * El paseo minimizado: flota arriba del menú en celular y tableta (`bottom`) y va
 * debajo de él en computadora (`side`), en el lugar del anuncio. Cada pantalla
 * dibuja la suya, como el menú; el tiempo es el mismo.
 */
export function WalkCard({ look }: { look: "bottom" | "side" }) {
  const { walk, open } = useWalk();
  // Solo entra animada si aparece estando ya en la pantalla, no en cada pantalla nueva.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  // Al terminar conserva a quienes iban mientras se va.
  const [last, setLast] = useState(walk);
  if (walk && walk !== last) setLast(walk);
  const shown = walk ?? last;

  return (
    <div className={styles.card} data-walk-card={look} data-ready={ready || undefined} data-paused={shown?.since === null || undefined} hidden={!walk || open}>
      {shown ? (
        <>
          <button type="button" className={styles.back} aria-haspopup="dialog" onClick={resumeWindow}>
            <span className="visuallyHidden">{t.open}</span>
            <span className={styles.pets} aria-hidden="true">
              {shown.pets.slice(0, FACES).map((pet) => (
                <span key={pet.id}>{pet.character ? <CharacterImage character={pet.character} /> : <Face look={pet.face} mood="usual" />}</span>
              ))}
            </span>
            <span className={styles.text}>
              <Time />
              <span>{shown.since === null ? t.paused : t.label}</span>
            </span>
          </button>
          <button type="button" className={styles.pause} aria-label={shown.since === null ? t.resume : t.pause} onClick={togglePause}>
            <Icon name={shown.since === null ? "playFill" : "pauseFill"} />
          </button>
        </>
      ) : null}
    </div>
  );
}

function Time() {
  return <b role="timer">{clockText(useWalkSeconds())}</b>;
}
