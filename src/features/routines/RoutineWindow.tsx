"use client";

import { createContext, type ReactNode, startTransition, use, useCallback, useEffect, useEffectEvent, useMemo, useState, useTransition, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, FormField, SwapMotion, ToastArea, useToast } from "@/design-system/patterns";
import { Button, DatePicker, Input, Switch } from "@/design-system/primitives";
import { addRhythm, EVERY_MAX, moreRoutinesFor, type Rhythm, ROUTINE_NAME_MAX, ROUTINE_UNITS, type RoutineKind, type RoutineUnit, routinesFor, usualRhythm } from "@/domain/routines/routines";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Face } from "@/features/diary/Face";
import { type DiaryPet, DiaryScene } from "@/features/diary/DiaryScene";
import { Sheet, SheetBack } from "@/features/documents/Sheet";
import { MEALS, type Meal, mealOf } from "@/domain/feeding/feeding";
import { MomentPicker, slotIcons } from "@/features/feeding/MomentPicker";
import { joinList } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { removeRoutine, restoreRoutine, saveRoutine } from "./actions";
import { dayText, momentsText, rhythmText, routineTitle } from "./labels";
import { RoutineArt, Tub } from "./RoutineArt";
import { RoutineRing } from "./RoutineRing";
import type { RoutineView } from "./routine-view";
import phrase from "@/features/forms/Phrase.module.css";
import row from "./Routines.module.css";
import styles from "./RoutineWindow.module.css";

const t = getMessages().routines;

export type RoutinePet = DiaryPet & { photoUrl: string | null };

type Start = { kind: RoutineKind } | { routine: RoutineView } | null;
type Routines = {
  /** Sin nada, a elegir el dibujo; con uno, directo a su frase; con una rutina, a cambiarla. */
  open: (start?: Start) => void;
  notify: (message: ReactNode) => void;
  /** La del perfil y todas las que la persona cuida. */
  pet: RoutinePet;
  pets: readonly RoutinePet[];
};
const RoutinesContext = createContext<Routines | null>(null);
/** La ventana de sus rutinas; null si en esta pantalla no se pueden cambiar. */
export const useRoutines = () => use(RoutinesContext);

/** La ventana de la pantalla visible, para «Registrar», que vive fuera de ella. */
let shown: { animalId: string; open: () => void } | null = null;
/** Si en esta pantalla se le puede agregar una rutina a esa mascota, abre la ventana. */
export function openRoutineHere(animalId: string): boolean {
  if (shown?.animalId !== animalId) return false;
  shown.open();
  return true;
}

/** Agregar o cambiar una rutina (maqueta aprobada el 28 dic 2026): se elige un dibujo y se completa una sola frase. */
export function RoutineWindow({
  pet,
  pets,
  today,
  arrival,
  children,
}: {
  pet: RoutinePet;
  /** Todas las que la persona cuida, ella incluida: una rutina puede ser de varias. */
  pets: readonly RoutinePet[];
  today: string;
  /** Se llegó aquí para agregar una; cambia en cada llegada. */
  arrival: string | null;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(arrival !== null);
  const [start, setStart] = useState<Start>(null);
  const [session, setSession] = useState(0);
  const [arrived, setArrived] = useState(arrival);
  const { toast, notify } = useToast();
  const openWindow = useCallback((next: Start = null) => {
    setStart(next);
    setSession((value) => value + 1);
    setOpen(true);
  }, []);
  // Next conserva el perfil montado entre visitas.
  if (arrived !== arrival) {
    setArrived(arrival);
    if (arrival !== null) openWindow();
  }

  const openLatest = useEffectEvent(() => openWindow());
  useEffect(() => {
    const mine = { animalId: pet.id, open: () => openLatest() };
    shown = mine;
    return () => {
      if (shown === mine) shown = null;
    };
  }, [pet.id]);
  useEffect(() => {
    if (arrival === null) return;
    // Al recargar o volver, no debe abrirse otra vez.
    const url = new URL(window.location.href);
    url.searchParams.delete("rutina");
    window.history.replaceState(null, "", url);
  }, [arrival]);

  const routines = useMemo(() => ({ open: openWindow, notify, pet, pets }), [openWindow, notify, pet, pets]);
  const undo = (id: string) => async () => notify((await restoreRoutine(id).catch(() => t.errors.failed)) ?? t.restored);
  return (
    <RoutinesContext value={routines}>
      {children}
      <RoutineSheet
        key={session}
        pet={pet}
        pets={pets}
        today={today}
        start={start}
        open={open}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          notify(t.saved);
        }}
        onRemoved={(id) => {
          setOpen(false);
          notify(
            <>
              <span>{t.removed}</span>
              <UndoButton run={undo(id)} />
            </>,
          );
        }}
      />
      <ToastArea toast={toast} />
    </RoutinesContext>
  );
}

export function UndoButton({ run }: { run: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className={row.undo} disabled={pending} onClick={() => start(run)}>
      {getMessages().diary.undo}
    </button>
  );
}

type Part = "name" | "pets" | "rhythm" | "day" | "time";
const partIcons = { name: "pencil", rhythm: "repeat", day: "calendar", time: "clock" } as const;
/** Cuántas caras caben en la frase; las demás van solo con su nombre. */
const FACES = 3;

/** Su foto o, si no tiene, su carita. */
function PetFace({ pet }: { pet: RoutinePet }) {
  return pet.photoUrl ? <PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} className={styles.face} /> : <Face look={pet.face} mood="usual" className={styles.face} />;
}

function RoutineSheet({
  pet,
  pets,
  today,
  start,
  open,
  onClose,
  onSaved,
  onRemoved,
}: {
  pet: RoutinePet;
  pets: readonly RoutinePet[];
  today: string;
  start: Start;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onRemoved: (id: string) => void;
}) {
  const routine = start && "routine" in start ? start.routine : null;
  const [kind, setKind] = useState<RoutineKind | null>(routine?.kind ?? (start && "kind" in start ? start.kind : null));
  const [name, setName] = useState(routine?.name ?? "");
  const [ids, setIds] = useState<readonly string[]>(routine?.animalIds ?? [pet.id]);
  const first = kind ? (routine?.rhythm ?? usualRhythm(kind)) : ({ schedule: "daily" } as const);
  const [rhythm, setRhythm] = useState<Rhythm>(first);
  /** null: sin tocarla, la fecha se calcula sola. */
  const [day, setDay] = useState<string | null>(routine && !routine.lastDoneOn ? routine.next : null);
  const [times, setTimes] = useState<Partial<Record<Meal, string>>>(() => Object.fromEntries((routine?.times ?? []).map((time) => [mealOf(time), time])));
  const moments = MEALS.filter((meal) => times[meal]);
  const [remind, setRemind] = useState(routine?.remind ?? true);
  const [morePets, setMorePets] = useState(false);
  const [moreKinds, setMoreKinds] = useState(false);
  const [part, setPart] = useState<Part | null>(null);
  // Al irse conserva su texto, para que el aviso se desvanezca con él.
  const [error, setError] = useState({ text: "", shown: false });
  const fail = (text: string) => setError({ text, shown: true });
  const clearError = () => setError((last) => ({ ...last, shown: false }));
  const [saving, startSaving] = useTransition();
  const [removing, startRemoving] = useTransition();

  const last = routine?.lastDoneOn ?? null;
  const counted = last && rhythm.schedule === "every" ? addRhythm(last, rhythm.count, rhythm.unit) : today;
  const startsOn = rhythm.schedule === "every" ? (day ?? (counted > today ? counted : today)) : today;

  const choose = (next: RoutineKind) =>
    startTransition(() => {
      setKind(next);
      setRhythm(usualRhythm(next));
      setPart(next === "other" ? "name" : null);
      clearError();
    });
  const toggle = (next: Part) => {
    clearError();
    startTransition(() => setPart(part === next ? null : next));
  };

  // Primero a quienes se les suele hacer y quien ya estaba; las demás, en «Ver más».
  const sorted = pets.toSorted((a, b) => Number(b.id === pet.id) - Number(a.id === pet.id));
  const usual = (one: RoutinePet) => !kind || one.id === pet.id || ids.includes(one.id) || routinesFor(one.careGroup).includes(kind);
  const offered = [...sorted.filter(usual), ...(morePets ? sorted.filter((one) => !usual(one)) : [])];
  const chosen = sorted.filter((one) => ids.includes(one.id));

  const save = () => {
    if (!kind) return;
    const missing: [Part, string] | null =
      kind === "other" && !name.trim()
        ? ["name", t.errors.name]
        : ids.length === 0
          ? ["pets", t.errors.pets]
          : rhythm.schedule === "weekdays" && rhythm.weekdays.length === 0
            ? ["rhythm", t.errors.weekdays]
            : null;
    if (missing) {
      startTransition(() => setPart(missing[0]));
      fail(missing[1]);
      return;
    }
    startSaving(async () => {
      const problem = await saveRoutine({
        id: routine?.id ?? null,
        kind,
        name: kind === "other" ? name : null,
        animalIds: [...ids],
        rhythm: rhythm.schedule === "weekdays" ? { ...rhythm, weekdays: [...rhythm.weekdays] } : rhythm,
        startsOn,
        times: rhythm.schedule === "every" ? [] : moments.map((moment) => times[moment]!),
        remind,
      }).catch(() => t.errors.failed);
      if (problem) fail(problem);
      else onSaved();
    });
  };

  const art = (which: Part) =>
    which === "pets" ? (
      <span className={styles.who} aria-hidden="true">
        {chosen.slice(0, FACES).map((one) => (
          <PetFace key={one.id} pet={one} />
        ))}
      </span>
    ) : which === "time" && moments.length > 0 ? (
      <span className={styles.moments}>
        {moments.map((moment) => (
          <Icon key={moment} name={slotIcons[moment]} />
        ))}
      </span>
    ) : (
      <Icon name={partIcons[which]} />
    );
  /** Una parte de la frase que se puede cambiar: su dibujo, lo elegido y la flecha que dice que se abre. */
  const pill = (which: Part, text: string) => (
    <button type="button" className={phrase.part} aria-expanded={part === which} aria-controls="rutina-parte" onClick={() => toggle(which)}>
      {art(which)}
      <span>{text}</span>
      <Icon name="chevronDown" className={phrase.arrow} />
    </button>
  );
  const names = joinList(chosen.map((one) => one.name));
  const when = rhythm.schedule === "every" ? "day" : "time";
  const whenSaid =
    rhythm.schedule !== "every" ? momentsText(moments) : last ? t.nextOn(dayText(startsOn, today)) : t.from(dayText(startsOn, today));
  const others = chosen.filter((one) => one.id !== pet.id);
  const main = chosen.find((one) => one.id === pet.id) ?? chosen[0] ?? pet;

  return (
    <Sheet
      open={open}
      wide
      sceneSmall={!kind}
      title={kind ? t.sentence : t.choose(pet.name)}
      lead={kind && !routine ? <SheetBack label={t.back} onClick={() => startTransition(() => setKind(null))} /> : undefined}
      scene={
        <DiaryScene pet={kind ? main : pet} friend={kind ? (others.find((one) => one.id !== main.id) ?? null) : null} shape="side" className={styles.sceneFill} bath={kind === "bath"}>
          {kind ? (
            <ViewTransition key={kind} exit="rowOut" default="none">
              <span className={kind === "bath" ? styles.tub : styles.thing}>{kind === "bath" ? <Tub /> : <RoutineArt kind={kind} named />}</span>
            </ViewTransition>
          ) : null}
        </DiaryScene>
      }
      locked={saving || removing}
      onClose={onClose}
    >
      {!kind ? (
        <SwapMotion key="choose">
          <div className={styles.kinds}>
            <Kinds kinds={routinesFor(pet.careGroup)} onChoose={choose} />
            {moreKinds ? (
              <SwapMotion>
                <Kinds kinds={moreRoutinesFor(pet.careGroup)} onChoose={choose} />
              </SwapMotion>
            ) : null}
            <Button variant="neutral" aria-expanded={moreKinds} onClick={() => startTransition(() => setMoreKinds(!moreKinds))}>
              {moreKinds ? t.seeLess : t.seeMore}
            </Button>
          </div>
        </SwapMotion>
      ) : (
        <SwapMotion key="sentence">
          <div data-draft={JSON.stringify([name, ids, rhythm, day, times, remind])} className={styles.form}>
            <p className={phrase.sentence}>
              {kind === "other" ? pill("name", name.trim() || t.kinds.other) : <span>{routineTitle({ kind, name: null })}</span>} <span>{t.for}</span>{" "}
              {pets.length > 1 ? pill("pets", names) : <span>{pet.name}</span>} {pill("rhythm", rhythmText(rhythm))} {pill(when, whenSaid)}
            </p>

            <div id="rutina-parte" className={phrase.place}>
              {/* Con CSS y no con ViewTransition: durante el cambio se pierden letras de lo que se escribe. */}
              {kind === "other" ? (
                <div hidden={part !== "name"} className={`${phrase.panel} enter`}>
                  <FormField id="rutina-nombre" label={t.ask.name}>
                    {(control) => (
                      <Input {...control} maxLength={ROUTINE_NAME_MAX} autoComplete="off" placeholder={t.namePlaceholder} value={name} onChange={(event) => setName(event.currentTarget.value)} />
                    )}
                  </FormField>
                </div>
              ) : null}
              {part === "pets" ? (
                <SwapMotion key="pets">
                  <div className={phrase.panel}>
                    <h3 className={phrase.question}>{t.ask.pets}</h3>
                    <div role="group" aria-label={t.ask.pets} className={phrase.chips}>
                      {offered.map((one) => (
                        <button
                          key={one.id}
                          type="button"
                          className={phrase.chip}
                          data-face=""
                          aria-pressed={ids.includes(one.id)}
                          onClick={() => startTransition(() => setIds((list) => (!list.includes(one.id) ? [...list, one.id] : list.length > 1 ? list.filter((id) => id !== one.id) : list)))}
                        >
                          <PetFace pet={one} />
                          {one.name}
                        </button>
                      ))}
                      {offered.length < pets.length ? (
                        <button type="button" className={phrase.chip} onClick={() => startTransition(() => setMorePets(true))}>
                          {t.seeMore}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </SwapMotion>
              ) : part === "rhythm" ? (
                <SwapMotion key="rhythm">
                  <RhythmPanel value={rhythm} usual={usualRhythm(kind)} onChange={setRhythm} />
                </SwapMotion>
              ) : part === "day" ? (
                <SwapMotion key="day">
                  <div className={phrase.panel}>
                    <FormField id="rutina-dia" label={last ? t.ask.nextDay : t.ask.day}>
                      {(control) => <DatePicker {...control} min={today} today={today} defaultValue={startsOn} onValueChange={(value) => setDay(value || null)} />}
                    </FormField>
                  </div>
                </SwapMotion>
              ) : part === "time" ? (
                <SwapMotion key="time">
                  <div className={phrase.panel}>
                    <h3 className={phrase.question}>{t.ask.time}</h3>
                    <p className={styles.hint}>{t.momentsHint}</p>
                    <MomentPicker id="rutina" label={t.ask.time} times={times} onChange={setTimes} />
                  </div>
                </SwapMotion>
              ) : null}
            </div>

            <Switch label={t.remind} hint={t.remindHint} checked={remind} onCheckedChange={setRemind} />

            <div hidden={!error.shown} className={`${styles.error} enter`}>
              <Alert tone="danger" announce="polite" title={error.text} />
            </div>
            <Button block loading={saving} loadingLabel={getMessages().health.saving} disabled={removing} onClick={save}>
              {t.save}
            </Button>
            {routine ? (
              <Button
                variant="ghost"
                block
                loading={removing}
                disabled={saving}
                onClick={() =>
                  startRemoving(async () => {
                    const problem = await removeRoutine(routine.id).catch(() => t.errors.failed);
                    if (problem) fail(problem);
                    else onRemoved(routine.id);
                  })
                }
              >
                {t.remove}
              </Button>
            ) : null}
          </div>
        </SwapMotion>
      )}
    </Sheet>
  );
}

/** Los dibujos para elegir. */
function Kinds({ kinds, onChoose }: { kinds: readonly RoutineKind[]; onChoose: (kind: RoutineKind) => void }) {
  return (
    <ul role="list" className={`${styles.choices} enterList`}>
      {kinds.map((one) => (
        <li key={one}>
          <button type="button" className={row.choice} onClick={() => onChoose(one)}>
            <RoutineRing>
              <RoutineArt kind={one} />
            </RoutineRing>
            <b>{t.kinds[one]}</b>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** «¿Cada cuándo?»: todos los días, ciertos días o cada tanto. */
function RhythmPanel({ value, usual, onChange }: { value: Rhythm; usual: Rhythm; onChange: (rhythm: Rhythm) => void }) {
  const every = value.schedule === "every" ? value : null;
  const step = (by: number) => every && onChange({ ...every, count: Math.min(EVERY_MAX, Math.max(1, every.count + by)) });
  const pick = (schedule: Rhythm["schedule"]) => {
    if (schedule === value.schedule) return;
    startTransition(() => {
      if (schedule === "daily") onChange({ schedule });
      else if (schedule === "weekdays") onChange({ schedule, weekdays: [1, 4] });
      else onChange(usual.schedule === "every" ? usual : { schedule, count: 2, unit: "day" });
    });
  };
  return (
    <div className={phrase.panel}>
      <h3 className={phrase.question}>{t.ask.rhythm}</h3>
      <div role="group" aria-label={t.ask.rhythm} className={phrase.chips}>
        {(["daily", "weekdays", "every"] as const).map((schedule) => (
          <button key={schedule} type="button" className={phrase.chip} aria-pressed={value.schedule === schedule} onClick={() => pick(schedule)}>
            {t.rhythms[schedule]}
          </button>
        ))}
      </div>
      {value.schedule === "weekdays" ? (
        <SwapMotion>
          <div role="group" aria-label={t.rhythms.weekdays} className={styles.week}>
            {getMessages().treatments.weekdayNames.map((name, index) => {
              const day = index + 1;
              const on = value.weekdays.includes(day);
              return (
                <button
                  key={name}
                  type="button"
                  className={`${phrase.chip} ${styles.weekday}`}
                  aria-label={name}
                  aria-pressed={on}
                  onClick={() => {
                    // Siempre queda al menos uno.
                    const next = on ? value.weekdays.filter((one) => one !== day) : [...value.weekdays, day];
                    if (next.length > 0) onChange({ schedule: "weekdays", weekdays: next });
                  }}
                >
                  {name.charAt(0)}
                </button>
              );
            })}
          </div>
        </SwapMotion>
      ) : null}
      {every ? (
        <SwapMotion>
          <div className={styles.every}>
            <div role="group" aria-label={t.count} className={styles.stepper}>
              <button type="button" aria-label={t.less} disabled={every.count <= 1} onClick={() => step(-1)}>
                <Icon name="minus" />
              </button>
              <output aria-live="polite">{every.count}</output>
              <button type="button" aria-label={t.more} disabled={every.count >= EVERY_MAX} onClick={() => step(1)}>
                <Icon name="plus" />
              </button>
            </div>
            <div role="group" aria-label={t.unit} className={styles.units}>
              {ROUTINE_UNITS.map((unit: RoutineUnit) => (
                <button key={unit} type="button" className={phrase.chip} aria-pressed={every.unit === unit} onClick={() => onChange({ ...every, unit })}>
                  {t.units[unit]}
                </button>
              ))}
            </div>
          </div>
        </SwapMotion>
      ) : null}
    </div>
  );
}
