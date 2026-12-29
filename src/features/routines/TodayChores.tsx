"use client";

import { type ReactNode, startTransition, useOptimistic, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Bowl } from "@/features/feeding/Bowl";
import { HomeSection } from "@/features/home/HomeSection";
import { getMessages } from "@/i18n";
import { markMeals, markRoutine } from "./actions";
import type { Chore } from "./chores";
import { RoutineArt } from "./RoutineArt";
import { RoutineRing } from "./RoutineRing";
import { UndoButton } from "./RoutineWindow";
import styles from "./Routines.module.css";

const t = getMessages().routines;

const send = ({ target }: Chore, done: boolean) =>
  ("routine" in target ? markRoutine(target.routine, done, target.moment) : markMeals(done || target.off.length === 0 ? target.on : target.off, target.time, done)).catch(() => t.errors.failed);

const art = ({ art }: Chore): ReactNode => ("kind" in art ? <RoutineArt kind={art.kind} named /> : <Bowl kinds={art.food} careGroup={art.careGroup} />);

/** «Rutinas de hoy» en la Agenda: una fila de dibujos, aparte de lo médico. */
export function TodayChores({ chores }: { chores: readonly Chore[] }) {
  const { toast, notify } = useToast();
  const [shown, mark] = useOptimistic(chores, (list, { key, done }: { key: string; done: boolean }) => list.map((item) => (item.key === key ? { ...item, done } : item)));
  const toggle = (chore: Chore) =>
    startTransition(async () => {
      mark({ key: chore.key, done: !chore.done });
      const problem = await send(chore, !chore.done);
      if (problem) notify(problem);
    });
  return (
    <>
      <ul role="list" className={`${styles.row} enterList`}>
        {shown.map((chore) => {
          const content = (
            <>
              <RoutineRing done={chore.done}>{art(chore)}</RoutineRing>
              <span className={styles.name}>
                {chore.title}
                <small>{chore.detail}</small>
              </span>
            </>
          );
          return (
            <ViewTransition key={chore.key} enter="rowIn" exit="rowOut" default="none">
              <li className={styles.item}>
                {chore.canMark ? (
                  <button type="button" className={styles.choice} aria-pressed={chore.done} onClick={() => toggle(chore)}>
                    {content}
                  </button>
                ) : (
                  content
                )}
              </li>
            </ViewTransition>
          );
        })}
      </ul>
      <div className={styles.overlays}>
        <ToastArea toast={toast} />
      </div>
    </>
  );
}

/** En Inicio, solo una: la que sigue hoy. Al marcarla deja su lugar a la otra. */
export function HomeChore({ chore, more, className }: { chore: Chore | null; /** Hay otras hoy. */ more: boolean; className?: string }) {
  const { toast, notify } = useToast();
  const [done, setDone] = useOptimistic(false);
  const mark = (item: Chore) =>
    startTransition(async () => {
      setDone(true);
      const problem = await send(item, true);
      // Lo que se acaba de marcar es lo que se desmarca.
      const undo = async () => {
        const target = "routine" in item.target ? item.target : { ...item.target, off: item.target.on };
        const failed = await send({ ...item, target }, false);
        if (failed) notify(failed);
      };
      notify(
        problem ?? (
          <>
            <span>{t.marked(item.title)}</span>
            <UndoButton run={undo} />
          </>
        ),
      );
    });
  return (
    <>
      {chore ? (
        <ViewTransition enter="rowIn" exit="rowOut" default="none">
          <HomeSection title={t.homeTitle} link={more ? { href: "/agenda", label: t.homeAll } : undefined} className={className}>
            <ViewTransition key={chore.key} enter="rowIn" exit="rowOut" default="none">
              <div className={styles.card}>
                <RoutineRing done={done}>{art(chore)}</RoutineRing>
                <span className={styles.cardText}>
                  <b>{chore.title}</b>
                  {chore.detail}
                </span>
                <button type="button" className={styles.check} aria-label={t.markDone(chore.title)} disabled={done} onClick={() => mark(chore)}>
                  <Icon name="check" />
                </button>
              </div>
            </ViewTransition>
          </HomeSection>
        </ViewTransition>
      ) : null}
      <div className={styles.overlays}>
        <ToastArea toast={toast} />
      </div>
    </>
  );
}
