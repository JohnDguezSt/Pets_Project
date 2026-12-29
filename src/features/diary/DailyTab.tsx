"use client";

import type { ReactNode } from "react";
import { HomeSection } from "@/features/home/HomeSection";
import { getMessages } from "@/i18n";
import styles from "./Diary.module.css";
import { MoodCard } from "./DiaryAdd";
import { type DiaryPet, DiaryScene } from "./DiaryScene";
import { useDiary } from "./DiaryWindow";
import { EntryArt } from "./EntryArt";
import type { EntryView } from "./entry-view";

const RECENT = 3;

/** «Día a día» en el perfil: cómo está hoy, con un toque, y los días pasados. `hasNotes`: hay notas de antes en su diario; `plate`, lo que come; `routines`, sus rutinas. */
export function DailyTab({
  pet,
  entries,
  today,
  hasNotes,
  plate,
  routines,
}: {
  pet: DiaryPet;
  entries: readonly EntryView[];
  today: string;
  hasNotes: boolean;
  plate: ReactNode;
  routines: ReactNode;
}) {
  const t = getMessages().diary;
  const openDiary = useDiary();
  const [last] = entries;
  const now = last?.day === today && last.mood ? last : null;
  const recent = (openDiary && now ? entries.slice(1) : entries).slice(0, RECENT);
  const link = entries.length > 0 || hasNotes ? { href: `/mis-mascotas/${pet.id}/diario` as const, label: t.see } : undefined;
  return (
    <div className={styles.daily}>
      {plate}
      {routines}
      {openDiary ? (
        <HomeSection title={t.ask} link={link}>
          <MoodCard pet={pet} now={now} scene={plate ? null : <DiaryScene pet={pet} className={styles.cardScene} />} />
        </HomeSection>
      ) : null}
      {recent.length > 0 ? (
        <HomeSection title={t.pastDays} link={openDiary ? undefined : link}>
          <ul role="list" className={`${styles.recent} enterList`}>
            {recent.map((entry) => {
              const content = (
                <>
                  <EntryArt face={pet.face} mood={entry.mood} photo={entry.photo} />
                  <small>{entry.when}</small>
                  <b>{entry.title}</b>
                </>
              );
              return (
                <li key={entry.id}>
                  {openDiary ? (
                    <button type="button" className={styles.recentItem} aria-haspopup="dialog" onClick={() => openDiary({ entry })}>
                      {content}
                    </button>
                  ) : (
                    <div className={styles.recentItem}>{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </HomeSection>
      ) : null}
    </div>
  );
}
