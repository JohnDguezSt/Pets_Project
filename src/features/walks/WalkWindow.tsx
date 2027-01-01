"use client";

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { ToastArea, useToast } from "@/design-system/patterns";
import { minutesOf, WALK_MAX_MINUTES, WALK_STEP_MINUTES } from "@/domain/walks/walks";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Face } from "@/features/diary/Face";
import { hasUnsaved, leaveSafely } from "@/features/forms/unsaved";
import { joinList } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { removeWalkAction, saveWalkAction } from "./actions";
import {
  closeWindow,
  connect,
  finishWalk,
  listen,
  noteWalk,
  removeWalk,
  saveWalk,
  showDone,
  startWalk,
  togglePause,
  toggleWalker,
  useWalk,
  useWalkSeconds,
  type WalkDone,
  type WalkerOption,
  type WalkNow,
  type WalkStep,
} from "./store";
import { FlipClock } from "./FlipClock";
import { walkTime } from "./walk-view";
import { WalkScene } from "./WalkScene";
import styles from "./WalkWindow.module.css";

const t = getMessages().walks;

/**
 * El paseo (maqueta aprobada el 28 dic 2026): quién va, el cronómetro y cuánto
 * duró. Llena la pantalla del teléfono; en tableta y computadora es una ventana al
 * centro. Cerrarla con el paseo en curso solo lo minimiza (WalkCard).
 */
export function WalkWindow() {
  const { walk, step, open, waiting } = useWalk();
  const ref = useRef<HTMLDialogElement>(null);
  const { toast, notify } = useToast();

  /** Con los minutos cambiados y sin guardar, pregunta antes. */
  const dismiss = () => {
    if (ref.current) leaveSafely(ref.current, closeWindow);
  };
  const refused = useEffectEvent(() => notify(t.refused));
  useEffect(() => connect({ save: saveWalkAction, remove: removeWalkAction }, () => refused()), []);
  useEffect(() => listen(), []);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  // Next conserva las pantallas que se ocultan: no debe quedar abierta en una de ellas.
  useEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  // Cada parte conserva lo suyo mientras se desvanece.
  const [last, setLast] = useState<{ who?: Extract<WalkStep, { name: "who" }>; walk?: WalkNow; done?: WalkDone }>({});
  if (step?.name === "who" && step !== last.who) setLast({ ...last, who: step });
  if (walk && walk !== last.walk) setLast({ ...last, walk });
  if (step?.name === "done" && step.walk !== last.done) setLast({ ...last, done: step.walk });

  // Cada vez que se abre, los minutos empiezan de cero: lo que se dejó sin guardar no vuelve.
  const [seen, setSeen] = useState({ open, round: 0 });
  if (open !== seen.open) setSeen({ open, round: seen.round + (open ? 1 : 0) });

  const name = step?.name ?? "who";
  const pets = step?.name === "who" ? [...step.choice.usual, ...step.choice.rest].filter((pet) => step.seen.includes(pet.id)) : ((step?.name === "done" ? step.walk.pets : last.walk?.pets) ?? []);
  const going = step?.name === "who" ? step.chosen : pets.map((pet) => pet.id);

  return (
    <>
      <dialog
        ref={ref}
        className={styles.window}
        aria-label={name === "who" ? t.who : name === "walk" && last.walk ? titleOf(last.walk) : t.label}
        onCancel={(event) => {
          if (event.target !== event.currentTarget || !hasUnsaved(event.currentTarget)) return;
          event.preventDefault();
          if (event.cancelable) dismiss();
        }}
        onClose={(event) => {
          const dialog = event.currentTarget;
          if (event.target !== dialog || dialog.open) return;
          // Al segundo «atrás» seguido, el navegador la cierra sin avisar: se abre de nuevo para preguntar.
          if (open && hasUnsaved(dialog)) {
            dialog.showModal();
            return dismiss();
          }
          closeWindow();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dismiss();
        }}
      >
        {step ? (
          <div className={styles.content}>
            <div className={styles.scene}>
              <WalkScene pets={pets} going={going} step={name} walking={name === "walk" && walk?.since != null} />
            </div>
            <div className={styles.panels}>
              <Panel shown={name === "who"} close={t.close} onClose={dismiss}>
                {last.who ? <Who step={last.who} /> : null}
              </Panel>
              <Panel shown={name === "walk"} close={t.minimize} onClose={dismiss} icon="chevronDown">
                {last.walk ? <Going names={last.walk.pets.map((pet) => pet.name)} paused={last.walk.since === null} shown={name === "walk"} /> : null}
              </Panel>
              <Panel shown={name === "done"} close={t.close} onClose={dismiss}>
                {last.done ? (
                  <Done
                    key={`${last.done.kind}${last.done.id}${seen.round}`}
                    walk={last.done}
                    waiting={waiting}
                    onRemoved={(walk) =>
                      notify(
                        <>
                          <span>{t.removed}</span>
                          <button
                            type="button"
                            className={styles.undo}
                            onClick={() => {
                              saveWalk({ ...walk, kind: "past", id: crypto.randomUUID() });
                              notify(t.restored);
                            }}
                          >
                            {t.undo}
                          </button>
                        </>,
                      )
                    }
                  />
                ) : null}
              </Panel>
            </div>
          </div>
        ) : null}
      </dialog>
      <ToastArea toast={toast} />
    </>
  );
}

const titleOf = (walk: WalkNow) => t.with(joinList(walk.pets.map((pet) => pet.name)));

/** Una de las tres partes. Las otras quedan ocultas y se desvanecen con CSS. */
function Panel({ shown, close, onClose, icon = "x", children }: { shown: boolean; close: string; onClose: () => void; icon?: "x" | "chevronDown"; children: ReactNode }) {
  return (
    <section className={styles.panel} hidden={!shown}>
      <div className={styles.head}>
        <button type="button" className={styles.close} aria-label={close} onClick={onClose}>
          <Icon name={icon} />
        </button>
      </div>
      {children}
    </section>
  );
}

function Who({ step }: { step: Extract<WalkStep, { name: "who" }> }) {
  const [more, setMore] = useState(false);
  const { usual, rest, today } = step.choice;
  const option = (pet: WalkerOption) => (
    <button key={pet.id} type="button" className={styles.pet} aria-pressed={step.chosen.includes(pet.id)} onClick={() => toggleWalker(pet.id)}>
      <span className={styles.photo}>
        {pet.photoUrl ? <PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} className={styles.picture} /> : <Face look={pet.face} mood="usual" />}
        <span className={styles.tick}>
          <Icon name="check" />
        </span>
      </span>
      {pet.name}
    </button>
  );
  return (
    <>
      <div className={styles.space} />
      <h2 className={styles.title}>{t.who}</h2>
      <div role="group" aria-label={t.who} className={styles.pets}>
        {usual.map(option)}
        {rest.length > 0 && !more ? (
          <button type="button" className={styles.morePets} onClick={() => setMore(true)}>
            {t.more}
          </button>
        ) : null}
        {more ? rest.map(option) : null}
      </div>
      {today.length > 0 ? (
        <div role="group" aria-label={t.today} className={styles.before}>
          {today.map((walk) => (
            <button key={walk.id} type="button" className={styles.chip} onClick={() => showDone(walk)}>
              {t.one(walkTime(walk.startedAt), t.length(minutesOf(walk.seconds)))}
            </button>
          ))}
        </div>
      ) : null}
      <div className={styles.foot}>
        <button type="button" className={styles.main} onClick={startWalk}>
          <Icon name="playFill" />
          {t.start}
        </button>
        <button type="button" className={styles.plain} onClick={noteWalk}>
          {t.noted}
        </button>
      </div>
    </>
  );
}

/** Letras por renglón con las que los nombres ya van más chicos. */
const LONG = 9;

function Going({ names, paused, shown }: { names: readonly string[]; paused: boolean; shown: boolean }) {
  const lines = t.names(names);
  return (
    <>
      <div className={styles.space} />
      <h2 className={styles.along} data-long={lines.some((line) => line.length > LONG) || undefined}>
        <span className={styles.state} aria-live="polite">
          <span hidden={paused}>{t.along} </span>
          <span hidden={!paused}>{t.rest} </span>
        </span>
        {lines.map((line) => (
          <span key={line}>{line} </span>
        ))}
      </h2>
      <div className={styles.space} />
      <Clock running={shown} />
      <div className={styles.heads} />
      <div className={styles.foot} data-row="">
        <button type="button" className={styles.main} onClick={togglePause}>
          <Icon name={paused ? "playFill" : "pauseFill"} />
          {paused ? t.resume : t.pause}
        </button>
        <button type="button" className={styles.other} onClick={finishWalk}>
          {t.finish}
        </button>
      </div>
    </>
  );
}

function Clock({ running }: { running: boolean }) {
  const now = useWalkSeconds();
  // Al terminar se queda en lo último mientras se desvanece.
  const [seconds, setSeconds] = useState(now);
  if (running && now !== seconds && now > 0) setSeconds(now);
  return <FlipClock seconds={seconds} />;
}

function Done({ walk, waiting, onRemoved }: { walk: WalkDone; waiting: boolean; onRemoved: (walk: WalkDone) => void }) {
  const noted = walk.kind === "noted";
  const first = minutesOf(walk.seconds);
  const [fixing, setFixing] = useState(noted);
  const [text, setText] = useState(String(first));
  const minutes = Math.min(WALK_MAX_MINUTES, Math.max(1, Number(text) || 1));
  /** Tan corto que se cuenta en segundos, mientras no se corrija. */
  const short = !fixing && walk.seconds < 60;
  const shift = (by: number) => setText(String(Math.min(WALK_MAX_MINUTES, Math.max(1, by < 0 ? Math.ceil((minutes + by) / WALK_STEP_MINUTES) * WALK_STEP_MINUTES : Math.floor((minutes + by) / WALK_STEP_MINUTES) * WALK_STEP_MINUTES))));
  const ready = () => {
    if (noted || (fixing && minutes !== first)) saveWalk(walk, minutes * 60);
    closeWindow();
  };
  const startedAt = noted ? walk.startedAt + (first - minutes) * 60_000 : walk.startedAt;
  return (
    <form
      className={styles.done}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        ready();
      }}
    >
      <div className={styles.space} />
      <h2 className={styles.title} data-small="">
        {t.title[walk.kind]}
      </h2>
      <div className={styles.length}>
        <button type="button" className={styles.step} hidden={!fixing} aria-label={t.less} disabled={minutes <= 1} onClick={() => shift(-WALK_STEP_MINUTES)}>
          <Icon name="minus" />
        </button>
        <input
          className={styles.number}
          aria-label={short ? t.seconds(walk.seconds) : t.minutes(minutes)}
          inputMode="numeric"
          autoComplete="off"
          readOnly={!fixing}
          maxLength={4}
          size={Math.max(2, (short ? String(walk.seconds) : text).length)}
          value={short ? walk.seconds : text}
          onChange={(event) => setText(event.currentTarget.value.replace(/\D/g, ""))}
          onBlur={() => setText(String(minutes))}
        />
        <button type="button" className={styles.step} hidden={!fixing} aria-label={t.moreTime} disabled={minutes >= WALK_MAX_MINUTES} onClick={() => shift(WALK_STEP_MINUTES)}>
          <Icon name="plus" />
        </button>
      </div>
      <div className={styles.unit}>
        {short ? t.seconds(walk.seconds) : t.minutes(minutes)}
        {walk.mine && !noted ? (
          <button type="button" className={styles.fix} hidden={fixing} aria-label={t.fix} onClick={() => setFixing(true)}>
            <Icon name="pencil" />
          </button>
        ) : null}
      </div>
      <div className={styles.who}>
        {walk.pets.map((pet) => (
          <span key={pet.id} className={styles.chip}>
            {pet.name}
          </span>
        ))}
        <span>{t.todayAt(walkTime(startedAt))}</span>
      </div>
      <p className={styles.waiting} hidden={!waiting} aria-live="polite">
        {t.waiting}
      </p>
      <div className={styles.space} />
      <div className={styles.foot}>
        <button type="submit" className={styles.main}>
          {t.ready}
        </button>
        {walk.mine && !noted ? (
          <button
            type="button"
            className={styles.plain}
            onClick={() => {
              removeWalk(walk.id);
              closeWindow();
              onRemoved(walk);
            }}
          >
            {walk.kind === "new" ? t.discard : t.remove}
          </button>
        ) : null}
      </div>
    </form>
  );
}
