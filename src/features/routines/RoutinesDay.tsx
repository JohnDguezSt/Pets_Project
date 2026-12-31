"use client";

import { startTransition, useOptimistic, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { mealOf } from "@/domain/feeding/feeding";
import { type Moment, type RoutineKind, routinesFor } from "@/domain/routines/routines";
import { slotIcons } from "@/features/feeding/MomentPicker";
import { formatTime } from "@/features/treatments/format";
import { openWalk, type WalkDone } from "@/features/walks/store";
import { minutesOf } from "@/domain/walks/walks";
import { getMessages } from "@/i18n";
import { markRoutine } from "./actions";
import { RoutineArt } from "./RoutineArt";
import { RoutineRing } from "./RoutineRing";
import { byTurn, markedView, type RoutineView } from "./routine-view";
import { type RoutinePet, useRoutines } from "./RoutineWindow";
import styles from "./Routines.module.css";

const t = getMessages().routines;
/** Cuántas se proponen cuando aún no tiene. */
const IDEAS = 3;

/**
 * «Sus rutinas» en «Día a día» (maqueta aprobada el 28 dic 2026): el dibujo la
 * marca y su nombre la cambia. El de «Paseo» abre el cronómetro. Sin ninguna, propone las de su especie.
 */
export function RoutinesDay({ careGroup, routines, walks }: { careGroup: string; routines: readonly RoutineView[]; /** Los paseos de hoy de esta mascota. */ walks: readonly WalkDone[] }) {
  const window = useRoutines();
  const [shown, mark] = useOptimistic(routines, (list, { id, moment, done }: { id: string; moment: Moment; done: boolean }) =>
    list.map((item) => (item.id === id ? markedView(item, moment, done) : item)),
  );

  if (routines.length === 0 && !window) return null;
  const send = (id: string, moment: Moment, done: boolean) =>
    startTransition(async () => {
      mark({ id, moment, done });
      const problem = await markRoutine(id, done, moment).catch(() => t.errors.failed);
      if (problem) window?.notify(problem);
    });
  /** Su dibujo marca la de ahora o, si ya está, la primera que falte. */
  const toggle = ({ id, done, parts }: RoutineView) => {
    if (parts.length === 0) return send(id, "day", !done);
    const now = mealOf(`${String(new Date().getHours()).padStart(2, "0")}:00`);
    const open = parts.filter((part) => !part.done);
    const next = open.find((part) => part.moment === now) ?? open[0];
    send(id, (next ?? parts.at(-1)!).moment, next !== undefined);
  };
  /** A pasear: van las de la rutina; se ofrecen las que suelen pasear y las demás, en «Ver más». */
  const walk = (animalIds: readonly string[]) => {
    if (!window) return;
    const usual = (one: RoutinePet) => animalIds.includes(one.id) || routinesFor(one.careGroup).includes("walk");
    const sorted = window.pets.toSorted((a, b) => Number(animalIds.includes(b.id)) - Number(animalIds.includes(a.id)));
    openWalk({ usual: sorted.filter(usual), rest: sorted.filter((one) => !usual(one)), today: walks }, sorted.filter((one) => animalIds.includes(one.id)).map((one) => one.id));
  };
  const walked = walks.reduce((sum, one) => sum + one.seconds, 0);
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
            const when = item.kind === "walk" && walked > 0 ? `${item.when} · ${getMessages().walks.length(minutesOf(walked))}` : item.when;
            // Marcado a mano y sin cronómetro, un toque lo desmarca, como a las demás.
            const goes = item.kind === "walk" && !(item.done && walks.length === 0);
            const ring = (
              <RoutineRing progress={item.progress} done={item.done} parts={item.parts}>
                <RoutineArt kind={item.kind} named />
              </RoutineRing>
            );
            return (
              <ViewTransition key={id} enter="rowIn" exit="rowOut" default="none">
                <li className={styles.item}>
                  {window ? (
                    <>
                      <button type="button" className={styles.mark} aria-label={t.mark(item.title, when.toLocaleLowerCase("es-MX"))} aria-pressed={goes ? undefined : item.done} aria-haspopup={goes ? "dialog" : undefined} onClick={() => (goes ? walk(item.animalIds) : toggle(item))}>
                        {ring}
                      </button>
                      <button type="button" className={styles.name} aria-haspopup="dialog" onClick={() => window.open({ routine: item })}>
                        <span className="visuallyHidden">{t.edit}</span>
                        <span className={styles.label}>
                          {item.title}
                          <Icon name="pencil" />
                        </span>
                        <small>{when}</small>
                      </button>
                      {item.parts.length > 0 ? (
                        <div role="group" aria-label={item.title} className={styles.parts}>
                          {item.parts.map(({ moment, time, done }) => (
                            <button key={moment} type="button" className={styles.part} aria-label={t.partAt(t.moment[moment], formatTime(time))} aria-pressed={done} onClick={() => send(item.id, moment, !done)}>
                              <Icon name={slotIcons[moment]} />
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      {ring}
                      <span className={styles.name}>
                        {item.title}
                        <small>{when}</small>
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
