"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, startTransition, useOptimistic, useRef, useState, useTransition, ViewTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Block, type BlockTone, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { type CareItem, lifestyle, type Trait } from "@/domain/care/catalog";
import { inSentence } from "@/domain/care/conditions";
import { asksSize, type CareAnswer, type CareLists, type CarePet, type CareState, careQuestions, hasCareCatalog, suggestCare } from "@/domain/care/suggest";
import { BigNumber, DetailPage, detailHead, detailKicker, detailNote, detailTitle } from "@/features/animals/DetailPage";
import { conditionsHref } from "@/features/conditions/ConditionsRow";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { FormButton, FormLink } from "@/features/forms/FormShell";
import { formatRecordDate } from "@/features/health/format";
import { saveQuestions } from "@/features/visits/actions";
import { askHref, newQuestions, visitHref } from "@/features/visits/visit-view";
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

/** Opciones que se prenden y se apagan. */
function Chips({ label, options }: { label: string; options: readonly { key: string; label: string; on: boolean; onClick: () => void }[] }) {
  return (
    <div role="group" aria-label={label} className={styles.chips}>
      {options.map((option) => (
        <button key={option.key} type="button" className={styles.pick} aria-pressed={option.on} onClick={option.onClick}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Vacunas y revisiones para preguntar al veterinario (maqueta aprobada el 26 dic
 * 2026). Todo es sugerencia: nunca dice que algo falta. Las listas se calculan
 * aquí mismo, así que cambian al instante mientras se guarda.
 */
export function CareBoard({
  animal,
  pet,
  state: saved,
  treatments,
  visit,
  today,
}: {
  animal: { id: string; name: string; photoUrl: string | null; female: boolean; sterilized: boolean };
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
  const vaccines = lists.ask.filter(({ item }) => item.kind === "vaccine");
  const own = lists.ask.filter(({ item }) => item.kind === "condition");
  const checks = lists.ask.filter(({ item }) => item.kind === "check");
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

  const list = (entries: CareLists["ask"], tone: BlockTone, id: string, title: string, text: ReactNode) =>
    entries.length > 0 ? (
      <Block tone={tone}>
        <div className={detailHead}>
          <h2 id={id}>{title}</h2>
          <p>{text}</p>
        </div>
        <ul role="list" aria-labelledby={id} className={styles.cards}>
          {entries.map(({ item, why, saved: marked, maybeIn }) => (
            <Row key={item.key}>
              <div className={styles.card} role="group" aria-label={item.name}>
                <div className={styles.line}>
                  <Icon name={item.kind === "vaccine" ? "syringe" : item.icon} />
                  <div>
                    {item.kind === "condition" ? (
                      <span className={styles.because}>
                        {item.toConfirm ? t.conditions.suspected : t.conditions.because(item.because ?? "")}
                      </span>
                    ) : null}
                    <h3>{item.name}</h3>
                    <p>
                      {why}{" "}
                      {item.source ? (
                        <a href={item.source.url} target="_blank" rel="noreferrer" aria-label={t.source(item.source.name)}>
                          {item.source.name}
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
                  </div>
                </div>
                <div className={styles.answers}>
                  <button type="button" className={styles.pick} aria-haspopup={item.kind !== "vaccine" && !item.again ? undefined : "dialog"} onClick={() => already(item)}>
                    {item.kind === "vaccine" ? t.already.vaccine : t.already.check}
                  </button>
                  <button
                    type="button"
                    className={styles.pick}
                    aria-pressed={marked}
                    onClick={() => answer(item, marked ? null : "ask", marked ? t.unsaved : t.saved)}
                  >
                    {marked ? <Icon name="check" size="sm" /> : null}
                    {marked ? t.marked : t.ask}
                  </button>
                  <button type="button" className={styles.pick} onClick={() => answer(item, "declined", t.declinedDone)}>
                    {item.kind === "vaccine" ? t.declined.vaccine : t.declined.check}
                  </button>
                </div>
              </div>
            </Row>
          ))}
        </ul>
      </Block>
    ) : null;

  const window = target && target.kind !== "vaccine" && target.again ? t.window.check(target.again) : null;

  return (
    <>
      <DetailPage
        back={{ href: `/mis-mascotas/${animal.id}`, label: getMessages().health.backToProfile }}
        pet={animal}
        panel={
          <>
            <h1 ref={headingRef} tabIndex={-1} className={`${detailKicker} ${styles.heading}`}>
              {t.title(animal.name)}
            </h1>
            {lists.ask.length > 0 ? (
              <BigNumber value={String(lists.ask.length)}>
                {t.toAsk[0]}
                <br />
                {t.toAsk[1]}
              </BigNumber>
            ) : (
              <p className={detailTitle}>{t.nothing}</p>
            )}
            <p className={detailNote}>
              <Icon name="info" />
              <span>{pet.conditions.length > 0 ? t.disclaimerConditions : t.disclaimer}</span>
            </p>
            {lists.ask.length > 0 ? (
              <p className={detailNote}>
                <Icon name="circleHelp" />
                <span>{t.kept(kept)}</span>
              </p>
            ) : null}
            {visit ? (
              <>
                {missing.length > 0 ? (
                  <ViewTransition enter="rowIn" exit="rowOut" default="none">
                    <FormButton look="solid" busy={adding} pendingLabel={t.visit.adding} onClick={addToVisit}>
                      <Icon name="plus" />
                      {t.visit.add}
                    </FormButton>
                  </ViewTransition>
                ) : null}
                {missing.length > 0 || lists.ask.length > 0 ? (
                  <FormLink look={missing.length > 0 ? "outline" : "solid"} href={visitHref(visit)}>
                    <Icon name="calendar" />
                    {t.visit.see}
                  </FormLink>
                ) : null}
                {lists.ask.length > 0 ? (
                  <p className={detailNote}>{t.visit.state(formatRecordDate(visit.date, "day", "short"), kept, missing.length)}</p>
                ) : null}
              </>
            ) : lists.ask.length > 0 ? (
              <>
                <FormLink
                  look="solid"
                  href={askHref(animal.id)}
                  onClick={(event) => {
                    if (!saving.current || event.metaKey || event.ctrlKey || event.shiftKey) return;
                    event.preventDefault();
                    void saving.current.then(() => router.push(askHref(animal.id)));
                  }}
                >
                  <Icon name="calendarPlus" />
                  {t.visit.schedule}
                </FormLink>
                <p className={detailNote}>{kept > 0 ? t.visit.marked : t.visit.all}</p>
              </>
            ) : null}
          </>
        }
      >
        {list(
          own,
          "accent",
          "care-conditions",
          t.conditions.title,
          <Link href={conditionsHref(animal.id)} className={styles.more}>
            {t.conditions.link}
          </Link>,
        )}
        {warnings.length > 0 && hasCareCatalog(pet.species) ? (
          <Block tone="accent">
            <div className={styles.line}>
              <Icon name="firstAid" />
              <div>
                <h2>{t.before.title}</h2>
                <p>
                  {warnings.join(" ")} {t.before.why}
                </p>
              </div>
            </div>
          </Block>
        ) : null}
        {list(vaccines, "tint", "care-vaccines", t.vaccines.title, t.vaccines.text)}
        {list(checks, "cool", "care-checks", t.checks.title, t.checks.text)}
        {lists.ask.length === 0 ? (
          <Block tone="tint">
            <div className={styles.line}>
              <Icon name="circleCheck" />
              <div>
                <h2>{t.empty.title}</h2>
                <p>{t.empty.text}</p>
              </div>
            </div>
          </Block>
        ) : null}
        {pet.birthDate || !hasCareCatalog(pet.species) ? null : (
          <Block tone="white">
            <div className={styles.line}>
              <Icon name="cake" />
              <div>
                <h2>{t.noAge.title}</h2>
                <p>
                  {t.noAge.text} <Link href={`/mis-mascotas/${animal.id}/editar?dato=birth`}>{t.noAge.action}</Link>
                </p>
              </div>
            </div>
          </Block>
        )}
        {lists.later.length > 0 ? (
          <Block tone="cool">
            <div className={detailHead}>
              <h2 id="care-later">{t.later.title}</h2>
              <p>{t.later.text}</p>
            </div>
            <ul role="list" aria-labelledby="care-later" className={styles.points}>
              {lists.later.map(({ item, on }) => (
                <Row key={item.key}>
                  <Icon name="calendar" />
                  <span>
                    <b>{item.name}</b>, {t.later.from(formatRecordDate(on, "day", "short"))}
                  </span>
                </Row>
              ))}
            </ul>
          </Block>
        ) : null}
        {pet.species === "conejo" ? (
          <Block tone="tint">
            <div className={styles.line}>
              <Icon name="syringe" />
              <div>
                <h2>{t.noVaccines.title}</h2>
                <p>{t.noVaccines.text}</p>
              </div>
            </div>
          </Block>
        ) : null}
        {habits ? (
          <Block tone="accent">
            <div className={detailHead}>
              <h2>{t.lifestyle.title(animal.name)}</h2>
              <p>{t.lifestyle.text}</p>
            </div>
            <Chips
              label={t.lifestyle.title(animal.name)}
              options={[
                ...habits.map(({ trait, label }) => ({ key: trait, label, on: has(trait), onClick: () => toggle(trait) })),
                { key: "none", label: t.lifestyle.none, on: has("none"), onClick: none },
                ...(maybePregnant
                  ? [{ key: "pregnant", label: t.lifestyle.pregnant, on: has("pregnant"), onClick: () => toggle("pregnant") }]
                  : []),
              ]}
            />
            {asksSize(pet) ? (
              <>
                <h3 className={styles.subtitle}>{t.lifestyle.size}</h3>
                <Chips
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
            {pet.conditions.length > 0 ? null : (
              <Link href={conditionsHref(animal.id)} className={styles.pick}>
                <Icon name="firstAid" size="sm" />
                {getMessages().conditions.profile.ask}
              </Link>
            )}
          </Block>
        ) : null}
        {lists.settled.length > 0 ? (
          <Block tone="white">
            <h2 id="care-settled" className={styles.title}>
              {t.settled.title}
            </h2>
            <ul role="list" aria-labelledby="care-settled" className={styles.points}>
              {lists.settled.map(({ item, how, dose, within }) => (
                <Row key={item.key}>
                  <Icon name={(how === "declined" ? "ban" : "circleCheck") satisfies IconName} />
                  <span>
                    <b>{item.name}</b>
                    {dose && within ? t.settled.within(dose.name, formatRecordDate(dose.on, dose.precision, "short")) : dose ? t.settled.last(formatRecordDate(dose.on, dose.precision, "short")) : how === "declined" ? t.settled.declined : t.settled.done[item.kind]}
                  </span>
                  {how === "recorded" ? null : (
                    <button type="button" className={styles.undo} aria-label={t.settled.undoOf(item.name)} onClick={() => answer(item, null, t.settled.undone)}>
                      {t.settled.undo}
                    </button>
                  )}
                </Row>
              ))}
            </ul>
          </Block>
        ) : null}
      </DetailPage>
      <Sheet
        open={asking}
        kicker={target?.name}
        title={window ? window.title : t.window.vaccine.title}
        icon={window ? "calendar" : "syringe"}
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
        <SheetFoot>
          <Button variant="ghost" onClick={() => setAsking(false)}>
            {getMessages().ui.cancel}
          </Button>
        </SheetFoot>
      </Sheet>
      <ToastArea toast={toast} />
    </>
  );
}
