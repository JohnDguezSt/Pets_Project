"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, startTransition, useOptimistic, useRef, useState, useTransition, ViewTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Block, InfoName, ToastArea, useToast } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import { type CareItem, lifestyle, type Trait } from "@/domain/care/catalog";
import { inSentence } from "@/domain/care/conditions";
import { asksSize, type CareAnswer, type CareLists, type CarePet, type CareState, careQuestions, hasCareCatalog, suggestCare } from "@/domain/care/suggest";
import { conditionsHref } from "@/features/conditions/ConditionsRow";
import type { DiaryPet } from "@/features/diary/DiaryScene";
import { formatRecordDate } from "@/features/health/format";
import { HealthScene, LongTitle } from "@/features/health/HealthScene";
import { Landscape, LandscapeColumn, LandscapeColumns } from "@/features/shell/Landscape";
import { saveQuestions } from "@/features/visits/actions";
import { askHref, newQuestions, visitHref } from "@/features/visits/visit-view";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { Appointment } from "@/server/appointments";
import { answerCare, saveCareProfile } from "./actions";
import styles from "./CareBoard.module.css";

const SIZES = ["small", "medium", "large"] as const;

/** Entra y sale con animación al responder. */
function Row({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="rowIn" exit="rowOut" default="none">
      <li>{children}</li>
    </ViewTransition>
  );
}

const traitIcons: Record<Trait, IconName> = {
  boarding: "house",
  playmates: "pawPrint",
  countryside: "sun",
  outdoors: "sun",
  outdoor_mates: "pawPrint",
  events: "users",
  none: "ban",
  pregnant: "heart",
};

/** Opciones que se prenden y se apagan, con su dibujo. */
function Toggles({ label, options }: { label: string; options: readonly { key: string; label: string; icon?: IconName; on: boolean; onClick: () => void }[] }) {
  return (
    <div role="group" aria-label={label} className={styles.toggles} data-plain={options.every(({ icon }) => !icon) || undefined}>
      {options.map(({ key, label: text, icon, on, onClick }) => (
        <button key={key} type="button" className={styles.toggle} aria-pressed={on} onClick={onClick}>
          {icon ? (
            <span className={styles.toggleIcon}>
              <Icon name={on ? "check" : icon} />
            </span>
          ) : null}
          {text}
        </button>
      ))}
    </div>
  );
}

/** La primera frase a la vista; lo demás, al abrirla. */
function splitWhy(why: string): [string, string] {
  const [, first, rest] = /^(.+?[.?!])\s+(.+)$/s.exec(why) ?? [];
  return first && rest ? [first, rest] : [why, ""];
}

/** Lo mismo que se sabe de ella, en una tarjeta con su icono. */
function Note({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <Block tone="soft">
      <div className={styles.note}>
        <span className={styles.icon}>
          <Icon name={icon} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{children}</p>
        </div>
      </div>
    </Block>
  );
}

/**
 * Vacunas y revisiones para preguntar al veterinario (maqueta aprobada el 1 ene
 * 2027). Todo es sugerencia: nunca dice que algo falta. Las listas se calculan
 * aquí mismo, así que cambian al instante mientras se guarda.
 */
export function CareBoard({
  animal,
  looks,
  pet,
  state: saved,
  treatments,
  visit,
  today,
}: {
  animal: { id: string; name: string; female: boolean; sterilized: boolean };
  looks: DiaryPet;
  pet: CarePet;
  state: CareState;
  /** Medicamentos que toma ahora. */
  treatments: readonly string[];
  /** Su próxima cita, si tiene. */
  visit: Appointment | null;
  today: string;
}) {
  const t = getMessages().care;
  const [state, setState] = useOptimistic(saved);
  const { toast, notify } = useToast();
  const [target, setTarget] = useState<CareItem | null>(null);
  const [asking, setAsking] = useState(false);
  const router = useRouter();
  /** Lo último que se está guardando: la cita lee lo marcado ya guardado. */
  const saving = useRef<Promise<unknown> | null>(null);
  const [adding, add] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const lists = suggestCare(pet, state, today);
  const has = (trait: Trait) => state.traits.includes(trait);
  // Abierta al entrar: la que quizá ya venía en otra, o la primera.
  const [opened, setOpened] = useState<string | null>(() => (lists.ask.find(({ maybeIn }) => maybeIn) ?? lists.ask[0])?.item.key ?? null);
  const kept = lists.ask.filter((entry) => entry.saved).length;
  const habits = lifestyle[pet.species];

  /** Se ve cambiado de inmediato; si no se pudo guardar, regresa y lo dice. */
  const send = (next: CareState, action: () => Promise<string | null>, done?: string) =>
    startTransition(async () => {
      setState(next);
      const saved = action().catch(() => t.failed);
      saving.current = saved;
      const problem = await saved;
      if (saving.current === saved) saving.current = null;
      if (problem ?? done) notify(problem ?? done);
    });
  const answer = (item: CareItem, value: CareAnswer | null, done: string) => {
    const others = Object.fromEntries(Object.entries(state.answers).filter(([key]) => key !== item.key));
    send(
      { ...state, answers: value ? { ...others, [item.key]: { answer: value, on: today } } : others },
      () => answerCare(animal.id, item.key, value),
      done,
    );
    // La tarjeta se va de su lista: el foco no debe perderse con ella.
    if (value !== "ask") headingRef.current?.focus({ preventScroll: true });
  };
  const live = (traits: Trait[], size = state.size) => send({ ...state, traits, size }, () => saveCareProfile(animal.id, traits, size));
  const toggle = (trait: Trait) => {
    const others = state.traits.filter((item) => item !== trait);
    const isHabit = habits?.some((habit) => habit.trait === trait);
    live(has(trait) ? others : [...(isHabit ? others.filter((item) => item !== "none") : others), trait]);
  };
  const none = () => {
    const others = state.traits.filter((trait) => trait !== "none" && !habits?.some((habit) => habit.trait === trait));
    live(has("none") ? others : [...others, "none"]);
  };

  /** Lo marcado que su próxima cita todavía no lleva. */
  const missing = visit ? newQuestions(careQuestions(pet, state, today).questions, visit.questions) : [];
  const addToVisit = () =>
    add(async () => {
      if (!visit) return;
      const result = await saveQuestions(visit.id, [...visit.questions, ...missing]).catch(() => ({ ok: false as const, message: t.failed }));
      notify(result.ok ? t.visit.added : result.message);
    });

  const already = (item: CareItem) => {
    // Lo que se hace una sola vez no necesita saber cuándo.
    if (item.kind !== "vaccine" && !item.again) return answer(item, "done", t.window.noted);
    setTarget(item);
    setAsking(true);
  };
  const close = (value: CareAnswer | null, done?: string) => {
    setAsking(false);
    if (target && value && done) answer(target, value, done);
  };

  /** Lo que tiene hoy, confirmado por su veterinario. */
  const diseases = pet.conditions
    .filter(({ kind, suspected, resolved }) => kind === "condition" && !suspected && !resolved)
    .map(({ name }) => inSentence(name));
  const warnings = [
    treatments.length > 0 ? t.before.treatment(treatments) : null,
    ...pet.conditions
      .filter(({ kind }) => kind === "reaction")
      .map(({ name, note }) => t.before.reaction(/^vacunas?$/i.test(name.trim()) ? null : inSentence(name), note)),
    diseases.length > 0 ? t.before.conditions(diseases) : null,
    has("pregnant") ? t.before.pregnant : null,
  ].filter((text) => text !== null);
  const maybePregnant = animal.female && !animal.sterilized;

  const card = ({ item, why, saved: marked, maybeIn }: CareLists["ask"][number]) => {
    const [first, rest] = item.kind === "condition" ? [item.toConfirm ? t.conditions.suspected : t.conditions.because(item.because ?? ""), why] : splitWhy(why);
    const open = opened === item.key;
    return (
      <Row key={item.key}>
        <div className={styles.card} role="group" aria-label={item.name} data-marked={marked || undefined}>
          <div className={styles.line}>
            <button type="button" className={styles.open} aria-expanded={open} aria-controls={`care-${item.key}`} onClick={() => setOpened(open ? null : item.key)}>
              <span className={styles.icon}>
                <Icon name={item.kind === "vaccine" ? "syringe" : item.icon} />
              </span>
              <span className={styles.what}>
                <b>{item.name}</b>
                <small>{first}</small>
              </span>
            </button>
            <button type="button" className={styles.mark} aria-pressed={marked} aria-label={t.take(item.name)} onClick={() => answer(item, marked ? null : "ask", marked ? t.unsaved : t.saved)}>
              <span>
                <Icon name="check" />
              </span>
            </button>
          </div>
          <div id={`care-${item.key}`} className={styles.drawer} data-open={open || undefined}>
            <div className={styles.inner}>
              <div className={styles.more}>
                <p>
                  {rest}{" "}
                  {item.source ? (
                    <a href={item.source.url} target="_blank" rel="noreferrer">
                      {t.source(item.source.name)}
                      <span className="visuallyHidden">{t.newTab}</span>
                    </a>
                  ) : null}
                </p>
                {maybeIn ? (
                  <p>
                    {t.maybeIn.text(maybeIn.name, formatRecordDate(maybeIn.on, maybeIn.precision, "short"))}{" "}
                    <Link href={`/mis-mascotas/${animal.id}/registros/${maybeIn.id}/corregir`} aria-label={`${t.maybeIn.action}: ${maybeIn.name}`}>
                      {t.maybeIn.action}
                    </Link>
                  </p>
                ) : null}
                <div className={styles.answers}>
                  <button type="button" aria-haspopup={item.kind !== "vaccine" && !item.again ? undefined : "dialog"} onClick={() => already(item)}>
                    <Icon name="check" size="sm" />
                    {item.kind === "vaccine" ? t.already.vaccine : t.already.check}
                  </button>
                  <button type="button" onClick={() => answer(item, "declined", t.declinedDone)}>
                    {item.kind === "vaccine" ? t.declined.vaccine : t.declined.check}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Row>
    );
  };

  const window = target && target.kind !== "vaccine" && target.again ? t.window.check(target.again) : null;

  return (
    <>
      <Landscape
        kind="health"
        back={{ href: `/mis-mascotas/${animal.id}`, label: getMessages().health.backToProfile }}
        title={<LongTitle short={t.title.short} rest={t.title.rest} />}
        titleRef={headingRef}
        action={<InfoName label={t.infoLabel} text={t.info} />}
        scene={
          <HealthScene pet={looks} art="visit">
            {pet.conditions.length > 0 ? t.row.basisConditions : t.row.basis}
          </HealthScene>
        }
      >
        <LandscapeColumns wide>
          <LandscapeColumn>
            <Block tone="soft">
              {lists.ask.length > 0 ? (
                <>
                  <div className={styles.count}>
                    <b key={kept} aria-hidden="true">
                      {kept}
                    </b>
                    <div>
                      <h2 id="care-ask">
                        <span className="visuallyHidden">{kept} </span>
                        {t.going(kept)}
                      </h2>
                      <p>{visit ? t.visit.state(formatRecordDate(visit.date, "day", "short"), kept, missing.length) : t.choose}</p>
                    </div>
                  </div>
                  <ul role="list" aria-labelledby="care-ask" className={styles.cards}>
                    {lists.ask.map(card)}
                  </ul>
                </>
              ) : (
                <div className={styles.empty}>
                  <span className={styles.icon}>
                    <Icon name="check" />
                  </span>
                  <h2>{t.empty.title}</h2>
                  <p>{t.empty.text}</p>
                </div>
              )}
              {visit ? (
                <>
                  {missing.length > 0 ? (
                    <ViewTransition enter="rowIn" exit="rowOut" default="none">
                      <Button variant="next" block loading={adding} loadingLabel={t.visit.adding} onClick={addToVisit}>
                        <Icon name="plus" />
                        {t.visit.add}
                      </Button>
                    </ViewTransition>
                  ) : null}
                  {missing.length > 0 || lists.ask.length > 0 ? (
                    <ButtonLink variant={missing.length > 0 ? "neutral" : "next"} block href={visitHref(visit)}>
                      <Icon name="calendar" />
                      {t.visit.see}
                    </ButtonLink>
                  ) : null}
                </>
              ) : lists.ask.length > 0 ? (
                <ButtonLink
                  variant="next"
                  block
                  href={askHref(animal.id)}
                  onClick={(event) => {
                    if (!saving.current || event.metaKey || event.ctrlKey || event.shiftKey) return;
                    event.preventDefault();
                    void saving.current.then(() => router.push(askHref(animal.id)));
                  }}
                >
                  <Icon name="calendarPlus" />
                  {kept > 0 ? t.visit.schedule : t.visit.scheduleAll}
                </ButtonLink>
              ) : null}
            </Block>
          </LandscapeColumn>
          <LandscapeColumn>
            {warnings.length > 0 && hasCareCatalog(pet.species) ? (
              <Note icon={treatments.length > 0 ? "pill" : "firstAid"} title={t.before.title}>
                {warnings.join(" ")}
              </Note>
            ) : null}
            {pet.birthDate || !hasCareCatalog(pet.species) ? null : (
              <Note icon="cake" title={t.noAge.title}>
                {t.noAge.text} <Link href={`/mis-mascotas/${animal.id}/editar?dato=birth`}>{t.noAge.action}</Link>
              </Note>
            )}
            {pet.species === "conejo" ? (
              <Note icon="syringe" title={t.noVaccines.title}>
                {t.noVaccines.text}
              </Note>
            ) : null}
            {habits ? (
              <Block tone="soft">
                <h2 className={styles.title}>{t.lifestyle.title(animal.name)}</h2>
                <Toggles
                  label={t.lifestyle.title(animal.name)}
                  options={[
                    ...habits.map(({ trait, label }) => ({ key: trait, label, icon: traitIcons[trait], on: has(trait), onClick: () => toggle(trait) })),
                    { key: "none", label: t.lifestyle.none, icon: traitIcons.none, on: has("none"), onClick: none },
                    ...(maybePregnant
                      ? [{ key: "pregnant", label: t.lifestyle.pregnant, icon: traitIcons.pregnant, on: has("pregnant"), onClick: () => toggle("pregnant") }]
                      : []),
                  ]}
                />
                {asksSize(pet) ? (
                  <>
                    <h3 className={styles.subtitle}>{t.lifestyle.size}</h3>
                    <Toggles
                      label={t.lifestyle.size}
                      options={SIZES.map((size) => ({
                        key: size,
                        label: t.lifestyle.sizes[size],
                        on: state.size === size,
                        onClick: () => live([...state.traits], state.size === size ? null : size),
                      }))}
                    />
                  </>
                ) : null}
              </Block>
            ) : null}
            <Link href={conditionsHref(animal.id)} className={styles.conditions}>
              <span className={styles.icon}>
                <Icon name="firstAid" />
              </span>
              <b>{pet.conditions.length > 0 ? t.conditions.link : getMessages().conditions.profile.ask}</b>
              <Icon name="chevronRight" />
            </Link>
            {lists.later.length > 0 ? (
              <Block tone="soft">
                <h2 id="care-later" className={styles.title}>
                  {t.later.title}
                </h2>
                <ul role="list" aria-labelledby="care-later" className={styles.chips}>
                  {lists.later.map(({ item, on }) => (
                    <Row key={item.key}>
                      <span className={styles.chip}>
                        <Icon name="calendar" size="sm" />
                        <span>
                          {item.name}, {t.later.from(formatRecordDate(on, "day", "short"))}
                        </span>
                      </span>
                    </Row>
                  ))}
                </ul>
              </Block>
            ) : null}
            {lists.settled.length > 0 ? (
              <Block tone="soft">
                <h2 id="care-settled" className={styles.title}>
                  {t.settled.title}
                </h2>
                <ul role="list" aria-labelledby="care-settled" className={styles.chips}>
                  {lists.settled.map(({ item, how, dose, within }) => (
                    <Row key={item.key}>
                      <span className={styles.chip}>
                        <Icon name={how === "declined" ? "ban" : "check"} size="sm" />
                        <span>
                          {item.name}
                          {dose && within
                            ? t.settled.within(dose.name, formatRecordDate(dose.on, dose.precision, "short"))
                            : dose
                              ? t.settled.last(formatRecordDate(dose.on, dose.precision, "short"))
                              : how === "declined"
                                ? t.settled.declined
                                : t.settled.done[item.kind]}
                        </span>
                        {how === "recorded" ? null : (
                          <button type="button" aria-label={t.settled.undoOf(item.name)} onClick={() => answer(item, null, t.settled.undone)}>
                            <Icon name="undo" size="sm" />
                          </button>
                        )}
                      </span>
                    </Row>
                  ))}
                </ul>
              </Block>
            ) : null}
          </LandscapeColumn>
        </LandscapeColumns>
      </Landscape>
      <PetSheet
        open={asking}
        petId={animal.id}
        art={window ? "visit" : "vaccine"}
        kicker={target?.name}
        title={window ? window.title : t.window.vaccine.title}
        onClose={() => setAsking(false)}
      >
        <div className={styles.options}>
          {window ? (
            <button type="button" className={styles.option} data-main onClick={() => close("done", t.window.notedAgain)}>
              <b>{window.recent}</b>
              {t.window.recentText}
            </button>
          ) : (
            <Link
              href={`/mis-mascotas/${animal.id}/registrar/vacuna?nombre=${encodeURIComponent(target?.kind === "vaccine" ? target.rule : "")}`}
              className={styles.option}
              data-main
            >
              <b>{t.window.vaccine.known}</b>
              {t.window.vaccine.knownText}
            </Link>
          )}
          <button type="button" className={styles.option} onClick={() => (window ? close("ask", t.saved) : close("done", t.window.noted))}>
            <b>{window ? window.older : t.window.vaccine.unknown}</b>
            {window ? t.window.olderText : t.window.vaccine.unknownText}
          </button>
        </div>
      </PetSheet>
      <ToastArea toast={toast} />
    </>
  );
}
