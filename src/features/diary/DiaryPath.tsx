"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import { DoneArt } from "./DayDone";
import type { Done } from "./days";
import styles from "./DiaryPath.module.css";
import type { DiaryPet } from "./DiaryScene";
import { useDiary } from "./DiaryWindow";
import { EntryArt } from "./EntryArt";
import type { EntryView, NoteView } from "./entry-view";

/** `done`: lo que se hizo ese día; va en una sola de sus entradas. `date`: «miércoles 30 de diciembre». */
export type Step =
  | { type: "entry"; entry: EntryView; date: string; done: Done[] }
  | { type: "day"; day: string; when: string; date: string; done: Done[] }
  | { type: "note"; note: NoteView };
export type Month = { key: string; title: string; heading: boolean; steps: Step[] };

type Filter = "all" | Done["type"] | "entry";
type Opened = Extract<Step, { type: "entry" | "day" }>;

const keyOf = (step: Step) => (step.type === "entry" ? step.entry.id : step.type === "note" ? step.note.id : step.day);

/** Solo lo que se eligió ver; un paso que se queda sin nada no sale. */
function only(step: Step, filter: Filter): Step | null {
  if (filter === "all") return step;
  if (filter === "entry") return step.type === "entry" ? { ...step, done: [] } : null;
  if (step.type === "note") return null;
  const done = step.done.filter((item) => item.type === filter);
  return done.length > 0 ? { ...step, done } : null;
}

/** El camino de sus días (maqueta aprobada el 28 dic 2026): cada día con cómo estuvo y lo que se hizo. */
export function DiaryPath({ pet, months, today }: { pet: DiaryPet; months: readonly Month[]; today: string }) {
  const t = getMessages().diary;
  const openDiary = useDiary();
  const [filter, setFilter] = useState<Filter>("all");
  const [opened, setOpened] = useState<Opened | null>(null);
  const [open, setOpen] = useState(false);

  const all = months.flatMap((month) => month.steps);
  const types = (["walk", "meal", "chore"] as const).filter((type) => all.some((step) => step.type !== "note" && step.done.some((item) => item.type === type)));
  const shown = months
    .map((month) => ({ ...month, steps: month.steps.flatMap((step) => only(step, filter) ?? []) }))
    .filter((month) => month.steps.length > 0);
  /** Se abre con todo lo del día, aunque se esté viendo una sola cosa. */
  const openDay = (step: Step) => {
    const whole = all.find((item) => keyOf(item) === keyOf(step));
    if (!whole || whole.type === "note") return;
    setOpened(whole);
    setOpen(true);
  };

  return (
    <>
      {types.length > 0 ? (
        <div role="group" aria-label={t.filters.label} className={styles.filters}>
          {(["all", ...types, "entry"] as const).map((value) => (
            <button key={value} type="button" className={styles.filter} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {t.filters[value]}
            </button>
          ))}
        </div>
      ) : null}
      {shown.length === 0 ? <p className={styles.none}>{t.filters.none}</p> : null}
      {shown.map((month) => (
        <section key={month.key} aria-label={month.title} className={styles.month}>
          {month.heading ? <h2 className={styles.monthTitle}>{month.title}</h2> : null}
          <ol role="list" className={`${styles.path} enterList`}>
            {month.steps.map((step) => (
              <li key={keyOf(step)} className={styles.step}>
                {/* De este lado al otro; los puntos no se deforman aunque el paso crezca. */}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.trail} aria-hidden="true" focusable="false">
                  <path d="M0 0C0 55 100 45 100 100" />
                </svg>
                <PathStep pet={pet} step={step} onDay={openDay} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      {opened ? (
        <DaySheet
          pet={pet}
          step={opened}
          today={today}
          open={open}
          onClose={() => setOpen(false)}
          onEdit={
            openDiary
              ? () => {
                  setOpen(false);
                  openDiary(opened.type === "entry" ? { entry: opened.entry } : { day: opened.day });
                }
              : null
          }
        />
      ) : null}
    </>
  );
}

function DaySheet({ pet, step, today, open, onClose, onEdit }: { pet: DiaryPet; step: Opened; today: string; open: boolean; onClose: () => void; onEdit: (() => void) | null }) {
  const t = getMessages().diary;
  const entry = step.type === "entry" ? step.entry : null;
  const day = step.type === "entry" ? step.entry.day : step.day;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      kicker={day === today ? t.today : step.date}
      title={entry ? entry.title : t.day.untold}
      lead={<EntryArt face={pet.face} mood={entry?.mood ?? "usual"} photo={null} className={styles.small} />}
    >
      <div className={styles.dayBody}>
        {entry?.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- ya viene a su medida
          <img src={entry.photo} alt={t.photoAlt(entry.when)} className={styles.dayPhoto} />
        ) : null}
        {entry?.more ? <p>{entry.more}</p> : null}
        <ul role="list" aria-label={t.day.done} className={styles.doneList}>
          {step.done.map((item) => (
            <li key={item.key} className={styles.doneItem}>
              <span className={styles.doneArt} aria-hidden="true">
                <DoneArt done={item} />
              </span>
              <span>
                <b>{item.title}</b>
                <small>{item.sub}</small>
              </span>
              <strong>{item.value}</strong>
            </li>
          ))}
        </ul>
        {onEdit ? (
          <Button variant="neutral" block aria-haspopup="dialog" onClick={onEdit}>
            <Icon name="pencil" />
            {entry ? t.day.edit : t.day.note}
          </Button>
        ) : null}
      </div>
    </Sheet>
  );
}

/** Lo del día, en pastillas: paseos, comidas y cada rutina con su dibujo. */
function Chips({ done }: { done: readonly Done[] }) {
  const t = getMessages().diary;
  const walks = done.filter((item) => item.type === "walk");
  const minutes = walks.reduce((sum, item) => sum + (item.minutes ?? 0), 0);
  const untimed = walks.filter((item) => !item.minutes).length;
  const meals = done.filter((item) => item.type === "meal");
  const chores = [...Map.groupBy(done.filter((item) => item.type === "chore"), (item) => item.title)];
  const groups = [
    {
      items: walks,
      name: t.filters.walk,
      text: minutes === 0 ? t.day.walks(walks.length) : untimed > 0 ? t.day.andMore(t.day.minutes(minutes), untimed) : t.day.minutes(minutes),
    },
    { items: meals, name: t.filters.meal, text: String(meals.length) },
    ...chores.map(([title, items]) => ({ items, name: title, text: items.length > 1 ? `${title} ${items.length}` : title })),
  ].filter((group) => group.items.length > 0);
  return groups.length > 0 ? (
    <span className={styles.chips}>
      {groups.map(({ items, text, name }) => (
        <span key={name} className={styles.chip}>
          <span aria-hidden="true">
            <DoneArt done={items[0]!} />
          </span>
          {/* La de una rutina ya dice su nombre. */}
          {items[0]!.type === "chore" ? null : <span className="visuallyHidden">{name}: </span>}
          {text}
        </span>
      ))}
    </span>
  ) : null;
}

function PathStep({ pet, step, onDay }: { pet: DiaryPet; step: Step; onDay: (step: Step) => void }) {
  const t = getMessages().diary;
  const openDiary = useDiary();
  const shape = (art: ReactNode, when: string, title: string, more: string, done: readonly Done[] = []) => (
    <>
      <span className={styles.place}>{art}</span>
      <span className={styles.words}>
        <small>{when}</small>
        <b>{title}</b>
        {more ? <span className={styles.rest}>{more}</span> : null}
        <Chips done={done} />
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
  const entry = step.type === "entry" ? step.entry : null;
  const content = entry
    ? shape(
        <EntryArt face={pet.face} mood={entry.mood} photo={entry.photo} className={entry.mood || entry.photo ? styles.big : styles.small} />,
        entry.when,
        entry.title,
        entry.more,
        step.done,
      )
    : shape(<EntryArt face={pet.face} mood="usual" photo={null} className={`${styles.small} ${styles.untold}`} />, step.type === "day" ? step.when : "", t.day.untold, "", step.done);
  // Con algo hecho se abre el día completo; si no, directo a corregir cómo estuvo.
  if (step.done.length === 0 && entry && openDiary) {
    return (
      <button type="button" className={styles.link} aria-haspopup="dialog" onClick={() => openDiary({ entry })}>
        <span className="visuallyHidden">{t.path.edit}</span>
        {content}
      </button>
    );
  }
  return step.done.length > 0 ? (
    <button type="button" className={styles.link} aria-haspopup="dialog" onClick={() => onDay(step)}>
      <span className="visuallyHidden">{t.day.see}</span>
      {content}
    </button>
  ) : (
    <div className={styles.link}>{content}</div>
  );
}
