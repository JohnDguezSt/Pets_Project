"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { getMessages } from "@/i18n";
import styles from "./DiaryPath.module.css";
import type { DiaryPet } from "./DiaryScene";
import { useDiary } from "./DiaryWindow";
import { EntryArt } from "./EntryArt";
import type { EntryView, NoteView } from "./entry-view";

export type Step = { type: "entry"; entry: EntryView } | { type: "note"; note: NoteView };
export type Month = { key: string; title: string; steps: Step[] };

/** El camino de sus días (maqueta aprobada el 28 dic 2026): caritas, fotos y notas de antes, de un lado a otro. */
export function DiaryPath({ pet, months }: { pet: DiaryPet; months: readonly Month[] }) {
  return months.map((month, index) => (
    <section key={month.key} aria-label={month.title} className={styles.month}>
      {/* El primero ya lo dice el encabezado. */}
      {index > 0 ? <h2 className={styles.monthTitle}>{month.title}</h2> : null}
      <ol role="list" className={`${styles.path} enterList`}>
        {month.steps.map((step) => (
          <li key={step.type === "entry" ? step.entry.id : step.note.id} className={styles.step}>
            {/* De este lado al otro; los puntos no se deforman aunque el paso crezca. */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.trail} aria-hidden="true" focusable="false">
              <path d="M0 0C0 55 100 45 100 100" />
            </svg>
            <PathStep pet={pet} step={step} />
          </li>
        ))}
      </ol>
    </section>
  ));
}

function PathStep({ pet, step }: { pet: DiaryPet; step: Step }) {
  const t = getMessages().diary;
  const openDiary = useDiary();
  const shape = (art: ReactNode, when: string, title: string, more: string) => (
    <>
      <span className={styles.place}>{art}</span>
      <span className={styles.words}>
        <small>{when}</small>
        <b>{title}</b>
        {more ? <span className={styles.rest}>{more}</span> : null}
      </span>
    </>
  );
  if (step.type === "note") {
    const { id, when, note } = step.note;
    return (
      <Link href={`/mis-mascotas/${pet.id}/registros/${id}`} className={styles.link}>
        {shape(<EntryArt face={pet.face} mood={null} photo={null} className={styles.small} />, when, note, "")}
      </Link>
    );
  }
  const { entry } = step;
  const content = shape(
    <EntryArt face={pet.face} mood={entry.mood} photo={entry.photo} className={entry.mood || entry.photo ? styles.big : styles.small} />,
    entry.when,
    entry.title,
    entry.more,
  );
  return openDiary ? (
    <button type="button" className={styles.link} aria-haspopup="dialog" onClick={() => openDiary({ entry })}>
      <span className="visuallyHidden">{t.path.edit}</span>
      {content}
    </button>
  ) : (
    <div className={styles.link}>{content}</div>
  );
}
