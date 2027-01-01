"use client";

import { type ReactNode, startTransition, useOptimistic, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Bowl } from "@/features/feeding/Bowl";
import { HomeSection } from "@/features/home/HomeSection";
import { goWalk } from "@/features/walks/go";
import { useWalk, type WalkerOption } from "@/features/walks/store";
import { getMessages } from "@/i18n";
import { markMeals, markRoutine } from "./actions";
import { type Chore, isWalk } from "./chores";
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

/** En Inicio, la que sigue hoy, que al marcarla deja su lugar a la otra, y el paseo que falta: no se marca, se comienza. */
export function HomeChore({ chore, walk, more, pets, className }: { chore: Chore | null; walk: Chore | null; /** Hay otras hoy. */ more: boolean; /** Las que puede llevar a pasear. */ pets: readonly WalkerOption[]; className?: string }) {
  const walking = useWalk().walk !== null;
  const { toast, notify } = useToast();
  const [done, setDone] = useOptimistic(false);
  const shown = [chore, walk].filter((item, index, all): item is Chore => item !== null && all.findIndex((one) => one?.key === item.key) === index);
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
      {shown.length > 0 ? (
        <ViewTransition enter="rowIn" exit="rowOut" default="none">
          <HomeSection title={shown.length > 1 ? t.homeTitles : t.homeTitle} link={more ? { href: "/agenda", label: t.homeAll } : undefined} className={className}>
            <div className={styles.cards}>
              {shown.map((item) => (
                <ViewTransition key={item.key} enter="rowIn" exit="rowOut" default="none">
                  <div className={styles.card} data-walk={isWalk(item) || undefined}>
                    <RoutineRing done={!isWalk(item) && done}>{art(item)}</RoutineRing>
                    <span className={styles.cardText}>
                      <b>{item.title}</b>
                      {item.detail}
                    </span>
                    {isWalk(item) ? (
                      <button type="button" className={styles.go} aria-haspopup="dialog" onClick={() => goWalk(pets, item.animalIds)}>
                        <Icon name={walking ? "clock" : "playFill"} />
                        {walking ? getMessages().walks.back : getMessages().walks.start}
                      </button>
                    ) : (
                      <button type="button" className={styles.check} aria-label={t.markDone(item.title)} disabled={done} onClick={() => mark(item)}>
                        <Icon name="check" />
                      </button>
                    )}
                  </div>
                </ViewTransition>
              ))}
            </div>
          </HomeSection>
        </ViewTransition>
      ) : null}
      <div className={styles.overlays}>
        <ToastArea toast={toast} />
      </div>
    </>
  );
}
