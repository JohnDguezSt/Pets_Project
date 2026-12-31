"use client";

import { type ReactNode, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Block, type BlockTone, SwapMotion } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { conditionCare } from "@/domain/care/conditions";
import { splitAlerts } from "@/domain/conditions/conditions";
import { DetailPage, detailHead, detailKicker, detailNote, detailTitle } from "@/features/animals/DetailPage";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Sheet, sheetFace, SheetFoot } from "@/features/documents/Sheet";
import { FormButton, FormLink } from "@/features/forms/FormShell";
import { CareSpot } from "@/features/health/CareArt";
import { ArtDot } from "@/features/health/EntryRow";
import { getMessages } from "@/i18n";
import type { Condition } from "@/server/conditions";
import { declareNoConditions } from "./actions";
import styles from "./Conditions.module.css";
import { conditionDetail, conditionIcons, groupConditions } from "./format";
import { type ConditionPet, useConditionWindow } from "./useConditionWindow";

export type ConditionsData = {
  pet: ConditionPet;
  conditions: readonly Condition[];
  /** El texto libre de antes, mientras no se clasifique. */
  alerts: string | null;
  /** Cuándo dijo que no tiene ninguna, ya escrito. */
  declaredOn: string | null;
};

/** Afecciones y antecedentes de una mascota (maqueta aprobada el 26 dic 2026). */
export function ConditionsBoard({ toAsk, ...data }: ConditionsData & { /** Cuántas vacunas y revisiones hay para preguntar. */ toAsk: number }) {
  const { pet } = data;
  const t = getMessages().conditions;
  const { add, content, element } = useConditions(data);

  return (
    <DetailPage
      back={{ href: `/mis-mascotas/${pet.id}`, label: t.backToPet(pet.name) }}
      pet={pet}
      panel={
        <>
          <div>
            <p className={detailKicker}>{t.healthOf(pet.name)}</p>
            <h1 className={detailTitle}>{t.title}</h1>
          </div>
          <p className={detailNote}>
            <Icon name="info" />
            <span>{t.about}</span>
          </p>
          <FormButton look="solid" onClick={() => add("condition")}>
            <Icon name="plus" />
            {t.add}
          </FormButton>
          {toAsk > 0 ? (
            <FormLink look="outline" href={`/mis-mascotas/${pet.id}/preguntar`}>
              <Icon name="listChecks" />
              {t.toAsk(toAsk)}
            </FormLink>
          ) : null}
        </>
      }
    >
      {content}
      {element}
    </DetailPage>
  );
}

/** Lo mismo en una ventana, para no salir de lo que se está editando. Cada antecedente se guarda por su cuenta. */
export function ConditionsWindow({ open, onClose, ...data }: ConditionsData & { open: boolean; onClose: () => void }) {
  const { pet } = data;
  const t = getMessages().conditions;
  const { add, content, element, empty } = useConditions(data);
  return (
    <>
      <Sheet
        open={open}
        wide
        kicker={pet.name}
        title={t.title}
        lead={<PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} className={sheetFace} />}
        onClose={onClose}
      >
        {content}
        <SheetFoot>
          {empty ? null : (
            <Button variant="neutral" onClick={() => add("condition")}>
              <Icon name="plus" />
              {t.add}
            </Button>
          )}
          <Button variant={empty ? "neutral" : "primary"} onClick={onClose}>{t.backToEdit}</Button>
        </SheetFoot>
      </Sheet>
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

  const block = (key: "current" | "allergies" | "past", tone: BlockTone, items: readonly Condition[]) =>
    items.length > 0 ? (
      <Section key={key} id={key} tone={tone} title={t[key].title} text={t[key].text}>
        <ul role="list" className={styles.list}>
          {items.map((item) => (
            <ViewTransition key={item.id} enter="rowIn" exit="rowOut" default="none">
              <li>
                <ConditionRow species={pet.speciesSlug} item={item} onEdit={() => edit(item)} />
              </li>
            </ViewTransition>
          ))}
        </ul>
      </Section>
    ) : null;

  const content = (
    <>
      {written.length > 0 ? (
        <Section id="written" tone="accent" title={t.written.title} text={t.written.text}>
          <ul role="list" className={styles.list}>
            {written.map((item, index) => (
              <ViewTransition key={`${index}${item}`} enter="rowIn" exit="rowOut" default="none">
                <li className={styles.written}>
                  <p>«{item}»</p>
                  <button type="button" className={styles.round} aria-label={t.written.drop(item)} onClick={() => drop(item)}>
                    <Icon name="x" />
                  </button>
                  <div role="group" aria-label={t.written.what(item)} className={styles.answers}>
                    {(["condition", "allergy", "past"] as const).map((answer) => (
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
      ) : null}
      {empty ? (
        <SwapMotion key={String(declaredOn)}>
          <Block tone="tint" className={styles.empty}>
            <CareSpot kind="treatment" />
            <h2>{declaredOn ? t.empty.declaredTitle(pet.name) : t.empty.title(pet.name)}</h2>
            <p>{declaredOn ? t.empty.declaredText(declaredOn) : t.empty.text}</p>
            <div className={styles.emptyActions}>
              <Button onClick={() => add("condition")}>
                <Icon name="plus" />
                {t.empty.add}
              </Button>
              {declaredOn ? null : (
                <Button variant="ghost" loading={pending} onClick={() => run(() => declareNoConditions(pet.id), t.empty.declared)}>
                  {t.empty.none}
                </Button>
              )}
            </div>
          </Block>
        </SwapMotion>
      ) : null}
      {block("current", "tint", current)}
      {block("allergies", "accent", allergies)}
      {block("past", "cool", past)}
      {conditions.length > 0 ? (
        <Block tone="white" title={t.missing} id="missing">
          <div className={styles.more}>
            {(["allergy", "surgery"] as const).map((kind) => (
              <button key={kind} type="button" aria-haspopup="dialog" onClick={() => add(kind)}>
                <Icon name="plus" />
                {t.kinds[kind]}
              </button>
            ))}
          </div>
        </Block>
      ) : null}
    </>
  );
  return { add, content, element, empty };
}

function Section({ id, tone, title, text, children }: { id: string; tone: BlockTone; title: string; text: string; children: ReactNode }) {
  return (
    <Block tone={tone}>
      <section aria-labelledby={id} className={styles.section}>
        <div className={detailHead}>
          <h2 id={id}>{title}</h2>
          <p>{text}</p>
        </div>
        {children}
      </section>
    </Block>
  );
}

function ConditionRow({ species, item, onEdit }: { species: string; item: Condition; onEdit: () => void }) {
  const t = getMessages().conditions;
  const detail = conditionDetail(item);
  const care = conditionCare(species, item);
  return (
    <div className={styles.row}>
      <ArtDot icon={conditionIcons[item.kind]} />
      <div className={styles.text}>
        <h3>{item.name}</h3>
        {detail ? <p>{detail}</p> : null}
        {item.note ? <p>{item.note}</p> : null}
        {item.suspected ? <span className={styles.suspected}>{t.suspected}</span> : null}
      </div>
      <button type="button" className={styles.round} aria-haspopup="dialog" aria-label={t.edit(item.name)} onClick={onEdit}>
        <Icon name="pencil" />
      </button>
      {care ? (
        <p className={styles.effect}>
          <Icon name="listChecks" />
          <span>
            {care.toConfirm ? (
              t.effect.toConfirm
            ) : (
              <>
                <b>{care.name}</b>
                {care.every ? t.effect.every(care.every) : t.effect.vetDecides}
              </>
            )}
          </span>
        </p>
      ) : item.kind === "allergy" || item.kind === "reaction" ? (
        <p className={styles.effect} data-quiet>
          <Icon name="filePdf" />
          <span>{t.effect.report}</span>
        </p>
      ) : null}
    </div>
  );
}
