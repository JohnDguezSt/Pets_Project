"use client";

import { startTransition, useOptimistic, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { type RoutineKind, routinesFor } from "@/domain/routines/routines";
import { getMessages } from "@/i18n";
import { markRoutine } from "./actions";
import { whenText } from "./labels";
import { RoutineArt } from "./RoutineArt";
import { RoutineRing } from "./RoutineRing";
import { byTurn, type RoutineView } from "./routine-view";
import { useRoutines } from "./RoutineWindow";
import styles from "./Routines.module.css";

const t = getMessages().routines;
/** Cuántas se proponen cuando aún no tiene. */
const IDEAS = 3;

/**
 * «Sus rutinas» en «Día a día» (maqueta aprobada el 28 dic 2026): el dibujo la
 * marca y su nombre la cambia. Sin ninguna, propone las de su especie.
 */
export function RoutinesDay({ careGroup, routines }: { careGroup: string; routines: readonly RoutineView[] }) {
  const window = useRoutines();
  const [shown, mark] = useOptimistic(routines, (list, { id, done }: { id: string; done: boolean }) =>
    list.map((item) => (item.id === id ? { ...item, done, when: whenText({ done, days: done ? item.days : 0, time: item.time }) } : item)),
  );

  if (routines.length === 0 && !window) return null;
  const toggle = ({ id, done }: RoutineView) =>
    startTransition(async () => {
      mark({ id, done: !done });
      const problem = await markRoutine(id, !done).catch(() => t.errors.failed);
      if (problem) window?.notify(problem);
    });
  const ideas = routinesFor(careGroup)
    .filter((kind): kind is Exclude<RoutineKind, "other"> => kind !== "other")
    .slice(0, IDEAS);
  // El orden es el de antes de tocar: nada se mueve bajo el dedo.
  const order = routines.toSorted(byTurn).map((item) => item.id);

  return (
    <section aria-label={routines.length > 0 ? t.title : t.suggest}>
      <div className={styles.head}>
        <h2 className={styles.title}>{routines.length > 0 ? t.title : t.suggest}</h2>
        {window ? (
          <button type="button" className={styles.add} aria-haspopup="dialog" onClick={() => window.open()}>
            {t.add}
          </button>
        ) : null}
      </div>
      {routines.length === 0 ? (
        <ViewTransition key="ideas" enter="rowIn" exit="rowOut" default="none">
          <ul role="list" className={`${styles.row} enterList`}>
            {ideas.map((kind) => (
              <li key={kind} className={styles.item}>
                <button type="button" className={styles.choice} aria-haspopup="dialog" onClick={() => window?.open({ kind })}>
                  <RoutineRing>
                    <RoutineArt kind={kind} />
                  </RoutineRing>
                  <b>{t.kinds[kind]}</b>
                </button>
              </li>
            ))}
          </ul>
        </ViewTransition>
      ) : (
        <ul role="list" className={`${styles.row} enterList`}>
          {order.map((id) => {
            const item = shown.find((one) => one.id === id)!;
            const ring = (
              <RoutineRing progress={item.progress} done={item.done}>
                <RoutineArt kind={item.kind} named />
              </RoutineRing>
            );
            return (
              <ViewTransition key={id} enter="rowIn" exit="rowOut" default="none">
                <li className={styles.item}>
                  {window ? (
                    <>
                      <button type="button" className={styles.mark} aria-label={t.mark(item.title, item.when.toLocaleLowerCase("es-MX"))} aria-pressed={item.done} onClick={() => toggle(item)}>
                        {ring}
                      </button>
                      <button type="button" className={styles.name} aria-haspopup="dialog" onClick={() => window.open({ routine: item })}>
                        <span className="visuallyHidden">{t.edit}</span>
                        <span className={styles.label}>
                          {item.title}
                          <Icon name="pencil" />
                        </span>
                        <small>{item.when}</small>
                      </button>
                    </>
                  ) : (
                    <>
                      {ring}
                      <span className={styles.name}>
                        {item.title}
                        <small>{item.when}</small>
                      </span>
                    </>
                  )}
                </li>
              </ViewTransition>
            );
          })}
        </ul>
      )}
    </section>
  );
}
