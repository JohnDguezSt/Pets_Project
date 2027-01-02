"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Block, InfoName, SwapMotion } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { conditionCare, inSentence } from "@/domain/care/conditions";
import { splitAlerts } from "@/domain/conditions/conditions";
import type { DiaryPet } from "@/features/diary/DiaryScene";
import { SheetFoot } from "@/features/documents/Sheet";
import { HealthScene, LongTitle } from "@/features/health/HealthScene";
import { Landscape, LandscapeColumn, LandscapeColumns } from "@/features/shell/Landscape";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { Condition } from "@/server/conditions";
import { declareNoConditions } from "./actions";
import styles from "./Conditions.module.css";
import { conditionDetail, conditionIcons, groupConditions, sinceText } from "./format";
import { type ConditionPet, useConditionWindow } from "./useConditionWindow";

export type ConditionsData = {
  pet: ConditionPet;
  conditions: readonly Condition[];
  /** El texto libre de antes, mientras no se clasifique. */
  alerts: string | null;
  /** Cuándo dijo que no tiene ninguna, ya escrito. */
  declaredOn: string | null;
};

/**
 * Antecedentes de una mascota (maqueta aprobada el 1 ene 2027): primero lo que
 * no le pueden dar, en grande; luego lo que tiene y el camino de lo que ya pasó.
 */
export function ConditionsBoard({ toAsk, looks, ...data }: ConditionsData & { /** Cuántas vacunas y revisiones hay para preguntar. */ toAsk: number; looks: DiaryPet }) {
  const { pet } = data;
  const t = getMessages().conditions;
  const { summary, now, past, more, left, element } = useConditions(data);
  const ask =
    toAsk > 0 ? (
      <Link key="ask" href={`/mis-mascotas/${pet.id}/preguntar`} className={styles.ask}>
        <span className={styles.icon}>
          <Icon name="circleHelp" />
        </span>
        <span className={styles.text}>
          <b>{t.toAsk(toAsk)}</b>
          <small>{t.toAskText}</small>
        </span>
        <Icon name="chevronRight" />
      </Link>
    ) : null;

  return (
    <>
      <Landscape
        kind="health"
        back={{ href: `/mis-mascotas/${pet.id}`, label: t.backToPet(pet.name) }}
        title={<LongTitle short={t.page.title} rest={t.page.of(pet.name)} />}
        action={<InfoName label={t.page.infoLabel} text={t.about} />}
        scene={
          <HealthScene pet={looks} art="report">
            {summary}
          </HealthScene>
        }
      >
        {left === "empty" ? (
          <div className={styles.alone}>
            {more}
            {ask}
          </div>
        ) : (
          <LandscapeColumns>
            {/* Lo que no le den y lo que ya pasó, a la izquierda; sin ninguno, lo que tiene. */}
            <LandscapeColumn>
              {left === "now" ? now : now.slice(0, -1)}
              {past ? <div className={styles.past}>{past}</div> : null}
            </LandscapeColumn>
            <LandscapeColumn>
              {left === "now" ? null : now.at(-1)}
              <div className={styles.last}>
                {more}
                {ask}
              </div>
            </LandscapeColumn>
          </LandscapeColumns>
        )}
      </Landscape>
      {element}
    </>
  );
}

/** Lo mismo en una ventana, para no salir de lo que se está editando. Cada antecedente se guarda por su cuenta. */
export function ConditionsWindow({ open, onClose, ...data }: ConditionsData & { open: boolean; onClose: () => void }) {
  const { pet } = data;
  const t = getMessages().conditions;
  const { now, past, more, element } = useConditions(data);
  return (
    <>
      <PetSheet
        open={open}
        wide
        petId={pet.id}
        art="report"
        kicker={pet.name}
        title={t.title}
        onClose={onClose}
      >
        {now}
        {past}
        {more}
        <SheetFoot>
          <Button onClick={onClose}>{t.backToEdit}</Button>
        </SheetFoot>
      </PetSheet>
      {element}
    </>
  );
}

function useConditions({ pet, conditions, alerts, declaredOn }: ConditionsData) {
  const t = getMessages().conditions;
  const { add, edit, classify, drop, run, pending, element } = useConditionWindow(pet);
  const { current, allergies, past } = groupConditions(conditions);
  const written = splitAlerts(alerts);
  const empty = conditions.length === 0 && written.length === 0;

  const summary =
    current.length + allergies.length > 0
      ? t.count(allergies.filter(({ kind }) => kind === "allergy").length, allergies.filter(({ kind }) => kind === "reaction").length, current.length)
      : written.length > 0
        ? t.unsorted
        : past.length > 0
          ? t.pastOnly(past.length)
          : declaredOn
            ? t.profile.none
            : t.notYet;

  const tiles = (
    <div className={styles.tiles}>
      {(["allergy", "condition", "surgery"] as const).map((kind) => (
        <button key={kind} type="button" aria-haspopup="dialog" className={styles.tile} onClick={() => add(kind)}>
          <span className={styles.icon}>
            <Icon name={conditionIcons[kind]} />
          </span>
          {t.kinds[kind]}
        </button>
      ))}
    </div>
  );

  /** Con animación al entrar y al salir. */
  const list = (items: readonly Condition[], row: (item: Condition) => ReactNode, className = styles.list) => (
    <ul role="list" className={className}>
      {items.map((item) => (
        <ViewTransition key={item.id} enter="rowIn" exit="rowOut" default="none">
          <li>{row(item)}</li>
        </ViewTransition>
      ))}
    </ul>
  );

  /** Lo que está por clasificar, lo que no le den y, al final, lo que tiene. */
  const now = [
    written.length > 0 ? (
      <Section key="written" id="written" title={t.written.title} text={t.written.text} below>
        <ul role="list" className={styles.list}>
          {written.map((item, index) => (
            <ViewTransition key={`${index}${item}`} enter="rowIn" exit="rowOut" default="none">
              <li className={styles.written}>
                <p>«{item}»</p>
                <button type="button" className={styles.round} aria-label={t.written.drop(item)} onClick={() => drop(item)}>
                  <Icon name="x" />
                </button>
                <div role="group" aria-label={t.written.what(item)} className={styles.answers}>
                  {(["allergy", "condition", "past"] as const).map((answer) => (
                    <button key={answer} type="button" onClick={() => classify(item, answer)}>
                      {t.written.answers[answer]}
                    </button>
                  ))}
                </div>
              </li>
            </ViewTransition>
          ))}
        </ul>
      </Section>
    ) : null,
    allergies.length > 0 ? (
      <Section key="allergies" id="allergies" title={t.allergies.title} text={t.allergies.text}>
        {list(allergies, (item) => (
          <Row item={item} species={pet.speciesSlug} big onEdit={() => edit(item)}>
            {[item.kind === "reaction" ? t.kinds.reaction : null, item.note, sinceText(item)].filter(Boolean).join(". ")}
          </Row>
        ))}
      </Section>
    ) : null,
    current.length > 0 ? (
      <Section key="current" id="current" title={t.current.title}>
        {list(current, (item) => (
          <Row item={item} species={pet.speciesSlug} onEdit={() => edit(item)}>
            {[item.suspected ? t.toConfirm : null, conditionDetail(item), item.note].filter(Boolean).join(". ")}
          </Row>
        ))}
      </Section>
    ) : null,
  ];

  return {
    summary,
    element,
    now,
    past:
      past.length > 0 ? (
        <Section id="past" title={t.past.title}>
          {list(
            // Del más antiguo al más reciente; sin fecha, primero.
            past.toSorted((a, b) => (a.sinceOn ?? "").localeCompare(b.sinceOn ?? "")),
            (item) => (
              <button type="button" aria-haspopup="dialog" className={styles.moment} onClick={() => edit(item)}>
                <i>{item.sinceOn?.slice(0, 4) ?? t.past.noYear}</i>
                <span>
                  <span className="visuallyHidden">{t.edit} </span>
                  <b>{item.name}</b>
                  {item.note ? <small>{item.note}</small> : null}
                </span>
              </button>
            ),
            styles.path,
          )}
        </Section>
      ) : null,
    more: empty ? (
      <SwapMotion key={String(declaredOn)}>
        <div>
          <Block tone="soft">
            <div className={styles.empty}>
              {declaredOn ? (
                <span className={styles.icon}>
                  <Icon name="check" />
                </span>
              ) : null}
              <h2>{declaredOn ? t.empty.declaredTitle(pet.name) : t.empty.title(pet.name)}</h2>
              <p>{declaredOn ? t.empty.declaredText(declaredOn) : t.empty.text}</p>
              {tiles}
              {declaredOn ? null : (
                <Button variant="neutral" loading={pending} onClick={() => run(() => declareNoConditions(pet.id), t.empty.declared)}>
                  <Icon name="check" />
                  {t.empty.none}
                </Button>
              )}
            </div>
          </Block>
        </div>
      </SwapMotion>
    ) : (
      <Section id="more" title={t.add}>
        {tiles}
      </Section>
    ),
    /** Qué va en la primera columna. */
    left: empty ? ("empty" as const) : written.length + allergies.length + past.length > 0 ? ("past" as const) : ("now" as const),
  };
}

function Section({ id, title, text, below = false, children }: { id: string; title: string; text?: string; /** El texto es largo: va en su propio renglón. */ below?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <Block tone="soft">
        <div className={styles.head}>
          <h2 id={id}>{title}</h2>
          {text ? <p className={below ? styles.below : undefined}>{text}</p> : null}
        </div>
        {children}
      </Block>
    </section>
  );
}

/** Se toca completa para cambiarla o quitarla. */
function Row({ item, species, big = false, onEdit, children }: { item: Condition; species: string; /** Lo que no le den: su nombre, en grande. */ big?: boolean; onEdit: () => void; children: string }) {
  const t = getMessages().conditions;
  const care = conditionCare(species, item);
  return (
    <button type="button" aria-haspopup="dialog" className={styles.row} data-big={big || undefined} onClick={onEdit}>
      <span className={styles.line}>
        <span className={styles.icon}>
          <Icon name={big ? "warning" : conditionIcons[item.kind]} />
        </span>
        <span className={styles.text}>
          <span className="visuallyHidden">{t.edit} </span>
          <b>{item.name}</b>
          {children ? <small>{children}</small> : null}
        </span>
        {item.suspected ? <span className={styles.suspected}>{t.suspected}</span> : <Icon name="chevronRight" />}
      </span>
      {care && !care.toConfirm ? (
        <span className={styles.effect}>
          <Icon name="listChecks" />
          <span>{t.effect(inSentence(care.name), care.every)}</span>
        </span>
      ) : null}
    </button>
  );
}
