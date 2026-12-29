"use client";

import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { HomeSection } from "@/features/home/HomeSection";
import { getMessages } from "@/i18n";
import styles from "./Diary.module.css";
import type { DiaryPet } from "./DiaryScene";
import { useDiary } from "./DiaryWindow";
import type { EntryView } from "./entry-view";
import { MoodPicker } from "./MoodPicker";

/** Las cuatro caritas en su tarjeta; `now`, lo que ya se anotó hoy. */
export function MoodCard({ pet, now, scene }: { pet: DiaryPet; now: EntryView | null; scene?: ReactNode }) {
  const t = getMessages().diary;
  const openDiary = useDiary();
  if (!openDiary) return null;
  return (
    <div className={styles.card}>
      {scene}
      <div className={styles.cardBody}>
        <MoodPicker
          label={t.ask}
          face={pet.face}
          sex={pet.sex}
          value={now?.mood ?? null}
          opens
          onPick={(mood) => openDiary(now?.mood === mood ? { entry: now } : { mood })}
        />
        {now ? null : <p className={styles.hint}>{t.tapSaves}</p>}
      </div>
    </div>
  );
}

/** «¿Cómo está hoy?» en la página del diario. */
export function TodayCard({ pet, now }: { pet: DiaryPet; now: EntryView | null }) {
  return (
    <HomeSection title={getMessages().diary.ask}>
      <MoodCard pet={pet} now={now} />
    </HomeSection>
  );
}

/** El botón que abre la ventana, donde las caritas no están a la vista. */
export function AddToDiary({ className }: { className?: string }) {
  const openDiary = useDiary();
  return openDiary ? (
    <Button variant="neutral" className={className} aria-haspopup="dialog" onClick={() => openDiary()}>
      <Icon name="plus" />
      {getMessages().diary.path.add}
    </Button>
  ) : null;
}
