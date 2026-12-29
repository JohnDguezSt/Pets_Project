"use client";

import { createContext, type ReactNode, use, useCallback, useDeferredValue, useEffect, useEffectEvent, useMemo, useState, useTransition, ViewTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, FormField, NoticeMotion, ToastArea, useToast } from "@/design-system/patterns";
import { Button, DatePicker, Input, RadioGroup, Select, Switch } from "@/design-system/primitives";
import {
  AVOID_ITEMS,
  AVOID_MAX,
  FOOD_MAX,
  type FoodKind,
  kindsFor,
  type Meal,
  MEAL_HOURS,
  mealOf,
  MEALS,
  PORTION_MAX,
  REASON_MAX,
  timesOf,
} from "@/domain/feeding/feeding";
import { harmfulFor, harmfulIn, RAW_SOURCE, SWITCH_SOURCE } from "@/domain/feeding/harmful";
import { type DiaryPet, DiaryScene } from "@/features/diary/DiaryScene";
import { Sheet } from "@/features/documents/Sheet";
import { formatTime, joinList } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import type { FeedingPlan } from "@/server/feeding";
import { removePlate, restorePlate, savePlate } from "./actions";
import { Bowl } from "./Bowl";
import { FoodArt } from "./FoodArt";
import { foodExample, foodHint, foodKind, foodKinds } from "./labels";
import { Sources } from "./Sources";
import styles from "./Plate.module.css";

const t = getMessages().feeding;

type Plate = { open: () => void; notify: (message: ReactNode) => void };
const PlateContext = createContext<Plate | null>(null);

/** Abre la ventana de su plato; null si en esta pantalla no se puede cambiar. */
export const usePlate = () => use(PlateContext);

/** La ventana de la pantalla visible, para «Registrar», que vive fuera de ella. */
let shown: { animalId: string; open: () => void } | null = null;
/** Si en esta pantalla se puede armar el plato de esa mascota, abre la ventana. */
export function openPlateHere(animalId: string): boolean {
  if (shown?.animalId !== animalId) return false;
  shown.open();
  return true;
}

const slotIcons: Record<Meal, IconName> = { morning: "sunset", afternoon: "sun", night: "moon" };
const slotTimes = Object.fromEntries(MEALS.map((meal) => [meal, timesOf(meal)])) as Record<Meal, string[]>;

/** «El plato de…» (maqueta aprobada el 28 dic 2026): se arma tocando; solo el nombre se escribe, y es opcional. */
export function PlateWindow({
  pet,
  plan,
  allergies,
  today,
  arrival,
  children,
}: {
  pet: DiaryPet;
  /** Lo que come ahora. */
  plan: FeedingPlan | null;
  /** De sus antecedentes: siempre se evitan, no se escriben aquí. */
  allergies: readonly string[];
  today: string;
  /** Se llegó aquí para armarlo; cambia en cada llegada. */
  arrival: string | null;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(arrival !== null);
  const [session, setSession] = useState(0);
  const [arrived, setArrived] = useState(arrival);
  const { toast, notify } = useToast();
  const openWindow = useCallback(() => {
    setSession((value) => value + 1);
    setOpen(true);
  }, []);
  // Next conserva el perfil montado entre visitas.
  if (arrived !== arrival) {
    setArrived(arrival);
    if (arrival !== null) openWindow();
  }

  const openLatest = useEffectEvent(openWindow);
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
    url.searchParams.delete("plato");
    window.history.replaceState(null, "", url);
  }, [arrival]);

  const plate = useMemo(() => ({ open: openWindow, notify }), [openWindow, notify]);
  const undo = (id: string) => async () => notify((await restorePlate(pet.id, id).catch(() => t.errors.failed)) ?? t.restored);
  return (
    <PlateContext value={plate}>
      {children}
      <PlateSheet
        key={session}
        pet={pet}
        plan={plan}
        allergies={allergies}
        today={today}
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
    </PlateContext>
  );
}

function UndoButton({ run }: { run: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className={styles.undo} disabled={pending} onClick={() => start(run)}>
      {getMessages().diary.undo}
    </button>
  );
}

function PlateSheet({
  pet,
  plan,
  allergies,
  today,
  open,
  onClose,
  onSaved,
  onRemoved,
}: {
  pet: DiaryPet;
  plan: FeedingPlan | null;
  allergies: readonly string[];
  today: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onRemoved: (id: string) => void;
}) {
  // Lo que ya llevaba se sigue ofreciendo, aunque hoy no sea de los suyos.
  const offered = [...new Set([...kindsFor(pet.careGroup), ...(plan?.kinds ?? [])])];
  const [kinds, setKinds] = useState<readonly FoodKind[]>(plan?.kinds ?? offered.slice(0, 1));
  const [food, setFood] = useState(plan?.food ?? "");
  const [times, setTimes] = useState<Partial<Record<Meal, string>>>(() =>
    plan ? Object.fromEntries(plan.times.map((time) => [mealOf(time), time])) : { morning: MEAL_HOURS.morning.usual, night: MEAL_HOURS.night.usual },
  );
  const [more, setMore] = useState(false);
  const [portion, setPortion] = useState(plan?.portion ?? "");
  const [byVet, setByVet] = useState(plan?.byVet ?? false);
  const [remind, setRemind] = useState(plan?.remind ?? false);
  const [avoid, setAvoid] = useState<readonly string[]>(plan?.avoid ?? []);
  const [item, setItem] = useState("");
  const [changes, setChanges] = useState(true);
  const [from, setFrom] = useState(today);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [removing, startRemoving] = useTransition();

  /** Uno o varios, en el orden en que se eligen; el último que queda no se quita. */
  const toggle = (kind: FoodKind) =>
    setKinds((list) => (!list.includes(kind) ? [...list, kind] : list.length > 1 ? list.filter((one) => one !== kind) : list));

  // Sin nombre, basta con el tipo.
  const name = food.trim() || foodKinds(kinds, pet.careGroup);
  const sameKinds = plan?.kinds.length === kinds.length && plan.kinds.every((kind) => kinds.includes(kind));
  const other = plan !== null && (!sameKinds || plan.food !== name);

  // Lo que aparece o se quita según lo elegido va un paso atrás: así entra y sale animado sin frenar lo que se toca.
  const askDate = useDeferredValue(changes);
  const listed = useDeferredValue(avoid);
  const shownKinds = useDeferredValue(kinds);
  // Lo que depende de lo que se escribe entra y sale con CSS: durante un ViewTransition se pierden letras.
  const harmful = harmfulIn(food, pet.careGroup);
  const [warned, setWarned] = useState(harmful);
  if (harmful.length > 0 && harmful.join() !== warned.join()) setWarned(harmful);
  const notes = !shownKinds.includes("raw")
    ? []
    : [{ ...t.notes.raw, source: RAW_SOURCE }, ...(shownKinds.includes("kibble") ? [{ ...t.notes.mix, source: SWITCH_SOURCE }] : [])];

  const withItem = () => {
    const next = item.trim();
    const known = [...avoid, ...allergies].some((one) => one.toLocaleLowerCase("es-MX") === next.toLocaleLowerCase("es-MX"));
    return !next || known || avoid.length >= AVOID_ITEMS ? avoid : [...avoid, next];
  };
  const add = () => {
    setAvoid(withItem());
    setItem("");
  };

  const save = () =>
    startSaving(async () => {
      const problem = await savePlate({
        animalId: pet.id,
        kinds: [...kinds],
        food: name,
        portion,
        times: MEALS.flatMap((meal) => times[meal] ?? []),
        byVet,
        avoid: [...withItem()],
        remind,
        change: other && changes ? { from, reason } : null,
      }).catch(() => t.errors.failed);
      if (problem) setError(problem);
      else onSaved();
    });

  return (
    <Sheet
      open={open}
      wide
      title={t.title(pet.name)}
      scene={
        <DiaryScene pet={pet} shape="side" className={styles.sceneFill}>
          <span key={kinds.join()} className={styles.sceneBowl}>
            <Bowl kinds={kinds} careGroup={pet.careGroup} />
          </span>
        </DiaryScene>
      }
      locked={saving || removing}
      onClose={onClose}
    >
      <div className={styles.form}>
        <p className={styles.hint}>{t.pickHint}</p>
        <div role="group" aria-label={t.ask(pet.name)} className={styles.foods}>
          {offered.map((kind) => (
            <button key={kind} type="button" className={styles.foodPick} aria-pressed={kinds.includes(kind)} onClick={() => toggle(kind)}>
              <span className={styles.tick}>
                <Icon name="check" />
              </span>
              <Bowl kinds={[kind]} careGroup={pet.careGroup} className={styles.pickBowl} />
              <span>
                {foodKind(kind, pet.careGroup)}
                {foodHint(kind, pet.careGroup) ? <small>{foodHint(kind, pet.careGroup)}</small> : null}
              </span>
            </button>
          ))}
        </div>
        {/* Siempre presente: así se lee en voz alta lo que aparece. */}
        <div role="status" className={styles.notes}>
          {notes.map((note) => (
            <ViewTransition key={note.title} enter="rowIn" exit="rowOut" default="none">
              <p className={styles.note}>
                <Icon name="info" />
                <span>
                  <b>{note.title}</b>
                  {note.text}
                  <Sources list={[note.source]} />
                </span>
              </p>
            </ViewTransition>
          ))}
        </div>
        <FormField id="plato-alimento" label={t.foodLabel}>
          {(control) => (
            <Input
              {...control}
              maxLength={FOOD_MAX}
              autoComplete="off"
              placeholder={foodExample(kinds, pet.careGroup)}
              value={food}
              onChange={(event) => setFood(event.currentTarget.value)}
            />
          )}
        </FormField>
        <div role="status" className={styles.notes}>
          {warned.length > 0 ? (
            <p hidden={harmful.length === 0} className={`${styles.note} enter`}>
              <FoodArt item={warned[0]!} className={styles.noteArt} />
              <span>
                <b>{t.notes.harmful(pet.name)}</b>
                {joinList(warned.map((item) => t.harmful.items[item].name))}
                <Sources list={harmfulFor(pet.careGroup)?.sources ?? []} />
              </span>
            </p>
          ) : null}
        </div>

        {plan ? (
          <div hidden={!other} className={`${styles.changed} enter`}>
            <RadioGroup
              id="plato-cambio"
              name="plato-cambio"
              legend={t.changed.title}
              options={[
                { value: "yes", label: t.changed.yes },
                { value: "no", label: t.changed.no },
              ]}
              defaultValue="yes"
              onValueChange={(value) => setChanges(value === "yes")}
            />
            {askDate ? (
              <ViewTransition enter="rowIn" exit="rowOut" default="none">
                <div className={styles.fields}>
                  <p className={styles.hint}>{t.changed.text}</p>
                  <FormField id="plato-desde" label={t.changed.from}>
                    {(control) => <DatePicker {...control} max={today} today={today} defaultValue={from} onValueChange={(day) => setFrom(day || today)} />}
                  </FormField>
                  <FormField id="plato-porque" label={t.changed.reason}>
                    {(control) => (
                      <Input {...control} maxLength={REASON_MAX} placeholder={t.changed.reasonPlaceholder} value={reason} onChange={(event) => setReason(event.currentTarget.value)} />
                    )}
                  </FormField>
                </div>
              </ViewTransition>
            ) : null}
          </div>
        ) : null}

        <h3 className={styles.question}>{t.when}</h3>
        <div role="group" aria-label={t.when} className={styles.trio}>
          {MEALS.map((meal) => {
            const time = times[meal];
            return (
              <div key={meal} className={styles.slot} data-on={time ? "" : undefined}>
                <button
                  type="button"
                  className={styles.pick}
                  aria-pressed={time !== undefined}
                  onClick={() => setTimes((value) => ({ ...value, [meal]: value[meal] ? undefined : MEAL_HOURS[meal].usual }))}
                >
                  <Icon name={slotIcons[meal]} />
                  {t.slots[meal]}
                  {time ? null : <small>{t.addSlot}</small>}
                </button>
                {time ? (
                  <Select
                    id={`plato-${meal}`}
                    size="sm"
                    aria-label={t.hourOf(t.slots[meal])}
                    options={[...new Set([...slotTimes[meal], time])].map((value) => ({ value, label: formatTime(value) }))}
                    value={time}
                    onValueChange={(value) => setTimes((last) => ({ ...last, [meal]: value }))}
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        {MEALS.some((meal) => times[meal]) ? (
          <div className="enter">
            <Switch label={t.remind} hint={t.remindHint} checked={remind} onCheckedChange={setRemind} />
          </div>
        ) : null}

        <button type="button" className={styles.more} aria-expanded={more} aria-controls="plato-detalles" onClick={() => setMore(!more)}>
          <span>
            <b>{t.details}</b>
            <span className={styles.hint}>{t.detailsText}</span>
          </span>
          <Icon name="chevronDown" />
        </button>
        <div id="plato-detalles" hidden={!more} className={`${styles.fields} enter`}>
          <FormField id="plato-porcion" label={t.portion}>
            {(control) => (
              <Input {...control} maxLength={PORTION_MAX} autoComplete="off" placeholder={t.portionPlaceholder} value={portion} onChange={(event) => setPortion(event.currentTarget.value)} />
            )}
          </FormField>
          <Switch label={t.byVet} checked={byVet} onCheckedChange={setByVet} />
          <div className={styles.avoid}>
            <FormField id="plato-evitar" label={t.avoidLabel} hint={allergies.length > 0 ? t.fromConditions : undefined}>
              {(control) => (
                <span className={styles.adder}>
                  <Input
                    {...control}
                    maxLength={AVOID_MAX}
                    autoComplete="off"
                    placeholder={t.avoidPlaceholder}
                    value={item}
                    onChange={(event) => setItem(event.currentTarget.value)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      add();
                    }}
                  />
                  <Button variant="neutral" onClick={add}>
                    {t.avoidAdd}
                  </Button>
                </span>
              )}
            </FormField>
            {allergies.length + listed.length > 0 ? (
              <ul role="list" className={styles.items}>
                {allergies.map((one) => (
                  <li key={one}>
                    <Icon name="ban" />
                    {one}
                  </li>
                ))}
                {listed.map((one) => (
                  <ViewTransition key={one} enter="rowIn" exit="rowOut" default="none">
                    <li>
                      <Icon name="ban" />
                      {one}
                      <button type="button" className={styles.drop} aria-label={t.avoidDrop(one)} onClick={() => setAvoid(avoid.filter((value) => value !== one))}>
                        <Icon name="x" />
                      </button>
                    </li>
                  </ViewTransition>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        {error ? (
          <NoticeMotion>
            <Alert tone="danger" announce="polite" title={error} />
          </NoticeMotion>
        ) : null}
        <Button block loading={saving} loadingLabel={getMessages().health.saving} disabled={removing} onClick={save}>
          {t.done}
        </Button>
        {plan ? (
          <Button
            variant="ghost"
            block
            loading={removing}
            disabled={saving}
            onClick={() =>
              startRemoving(async () => {
                const problem = await removePlate(plan.id).catch(() => t.errors.failed);
                if (problem) setError(problem);
                else onRemoved(plan.id);
              })
            }
          >
            {t.remove}
          </Button>
        ) : null}
      </div>
    </Sheet>
  );
}
