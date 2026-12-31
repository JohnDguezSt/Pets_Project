"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import { Button, DatePicker, RadioGroup } from "@/design-system/primitives";
import { isStill } from "@/design-system/still";
import type { VaccinePart } from "@/domain/vaccines/schedule";
import { suggestNextVaccine } from "@/domain/vaccines/suggest";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { OptionalLabel } from "@/features/animals/KindFields";
import { getMessages } from "@/i18n";
import phrase from "@/features/forms/Phrase.module.css";
import type { HealthFormValues } from "./form-state";
import { formatRecordDate } from "./format";
import styles from "./NextDue.module.css";
import type { VaccineAid } from "./vaccine-aid";

type NextDueProps = {
  id: string;
  today: string;
  values: HealthFormValues;
  error?: string;
  pet?: VaccineAid["pet"];
  /** Lo que ya se escribió en los otros campos; al cambiar, se vuelve a sugerir. */
  vaccine: string;
  applied: string;
  /** Qué incluye, si es combinada. */
  parts?: readonly VaccinePart[];
  /** El registro que se corrige: no cuenta como aplicación anterior. */
  recordId?: string;
};

/**
 * Próxima fecha: la que indicó el veterinario o la que la app sugiere según la
 * vacuna. Lo sugerido no se guarda hasta tocar «Usar esta fecha», y se guarda
 * marcado como sugerencia.
 */
export function NextDue({ id, today, values, error, pet, vaccine, applied, parts, recordId }: NextDueProps) {
  const t = getMessages().health;
  const s = t.suggest;
  const [next, setNext] = useState(values.nextDue ?? "");
  const [accepted, setAccepted] = useState(Boolean(values.nextDue && values.nextSuggested));
  const contents = [...(parts ?? [])].sort().join();
  /** Lo que incluía al aceptar la fecha: si cambia, se ofrece la nueva sin quitar la que ya tenía. */
  const [agreed, setAgreed] = useState(contents);
  const [first, setFirst] = useState<boolean>();
  const [every, setEvery] = useState<number>();
  /** El calendario guarda su propio valor: cambia al poner o quitar la fecha desde la tarjeta. */
  const [picker, setPicker] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  /** El campo solo se ve al escribir otra fecha: lo normal es usar la sugerida. */
  const [writing, setWriting] = useState(error !== undefined);

  const put = (date: string, suggested: boolean) => {
    setNext(date);
    setWriting(false);
    setAccepted(suggested);
    setAgreed(contents);
    setPicker((count) => count + 1);
  };

  // Otra vacuna u otro día: la sugerencia aceptada ya no corresponde.
  const basis = `${vaccine}|${applied}`;
  const [known, setKnown] = useState({ basis, vaccine });
  if (known.basis !== basis) {
    setKnown({ basis, vaccine });
    if (known.vaccine !== vaccine) setFirst(undefined);
    setEvery(undefined);
    if (accepted) put("", false);
  }

  const suggestion = pet ? suggestNextVaccine(pet, { name: vaccine, applied, parts, first, every }, today, recordId) : ({ kind: "none" } as const);

  // Al elegir el día, la sugerencia queda a la vista aunque esté más abajo.
  const shownFor = useRef(applied);
  useEffect(() => {
    if (shownFor.current === applied) return;
    shownFor.current = applied;
    const calm = isStill();
    card.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [applied]);

  /** El botón que se tocó desaparece: el foco sigue en la tarjeta o en el campo. */
  const focusCard = () => requestAnimationFrame(() => card.current?.focus());
  const write = () => {
    setWriting(true);
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
  };

  const date = (iso: string) => formatRecordDate(iso, "day", "short");
  let hint: ReactNode = t.nextDueHint;
  let content: { tone?: "done" | "past"; key: string; body: ReactNode } | null = null;

  const outdated = accepted && agreed !== contents && suggestion.kind === "date" && suggestion.date !== next;

  if (accepted && !outdated) {
    hint = undefined;
    content = {
      key: "accepted",
      tone: "done",
      body: (
        <>
          <Line icon="calendarCheck" kicker={t.nextDue} title={date(next)} big>
            {s.accepted.text}
          </Line>
          <button
            type="button"
            className={styles.link}
            onClick={() => {
              put("", false);
              focusCard();
            }}
          >
            {s.remove}
          </button>
        </>
      ),
    };
  } else if (next && !outdated) {
    hint = undefined;
    content = {
      key: "own",
      tone: "done",
      body: (
        <Line icon="calendarCheck" kicker={t.nextDue} title={date(next)} big>
          {suggestion.kind === "date" && suggestion.date !== next ? s.own.text(date(suggestion.date)) : t.nextDueHint}
        </Line>
      ),
    };
  } else if (suggestion.kind === "none") {
    if (pet) hint = s.emptyHint;
  } else {
    hint = suggestion.kind === "date" ? s.vetFirst : undefined;
    const line = (icon: IconName, { title, text }: { title: string; text: string }) => (
      <Line icon={icon} title={title}>
        {text}
      </Line>
    );
    content = {
      key: suggestion.kind,
      tone: suggestion.kind === "past" ? "past" : undefined,
      body:
        suggestion.kind === "unknown" ? (
          line("info", s.unknown)
        ) : suggestion.kind === "needsDate" ? (
          line("lightbulb", { title: s.usually(suggestion.rule.every), text: s.needsDate })
        ) : suggestion.kind === "needsMonth" ? (
          line("lightbulb", s.needsMonth)
        ) : suggestion.kind === "superseded" ? (
          line("circleCheck", { title: s.superseded.title, text: s.superseded.text(pet!.name, date(suggestion.by)) })
        ) : suggestion.kind === "asksFirst" ? (
          <>
            {line("circleHelp", { title: s.first.title(pet!.name), text: s.first.text })}
            <div className={styles.answers}>
              {([true, false] as const).map((answer) => (
                <Button
                  key={String(answer)}
                  variant="secondary"
                  onClick={() => {
                    setFirst(answer);
                    focusCard();
                  }}
                >
                  {answer ? s.first.yes : s.first.no}
                </Button>
              ))}
            </div>
          </>
        ) : suggestion.kind === "past" ? (
          <>
            {line("calendar", {
              title: s.past.title(formatRecordDate(suggestion.date, suggestion.approximate ? "month" : "day", "short"), suggestion.approximate),
              text: s.past.text,
            })}
            {/* Guarda antes de cambiar de pantalla: así no se pierde lo escrito. Al corregir no se ofrece. */}
            {recordId ? null : (
              <SubmitButton name="then_visit" variant="secondary" block pendingLabel={t.saving}>
                {s.past.book}
              </SubmitButton>
            )}
          </>
        ) : (
          <>
            <Line icon="lightbulb" kicker={suggestion.approximate ? s.kickerApprox : s.kicker} title={date(suggestion.date)} big>
              {suggestion.reason === "booster"
                ? s.reasons.booster(suggestion.every ?? suggestion.rule.every)
                : suggestion.reason === "young"
                  ? s.reasons.young(s.young(pet!.species, pet!.female), (suggestion.rule.secondDoseDays ?? 0) / 7, suggestion.rule.youngUntilWeeks ?? 0)
                  : suggestion.reason === "second"
                    ? s.reasons.second((suggestion.rule.secondDoseDays ?? 0) / 7)
                    : suggestion.reason === "atMonths"
                      ? s.reasons.atMonths(suggestion.rule.againAtMonths ?? 0)
                      : s.reasons.firstBooster}{" "}
              <a className={styles.source} href={suggestion.rule.source.url} target="_blank" rel="noopener noreferrer">
                {suggestion.rule.source.name}
                <span className="visuallyHidden"> {s.newTab}</span>
              </a>
            </Line>
            {suggestion.every && suggestion.rule.options ? (
              <RadioGroup
                key={suggestion.reason}
                id={`${id}every`}
                name="vaccine_every"
                legend={<span className="visuallyHidden">{s.everyLegend}</span>}
                appearance="chips"
                defaultValue={String(suggestion.every)}
                options={suggestion.rule.options.map((years) => ({ value: String(years), label: s.every(years) }))}
                onValueChange={(years) => setEvery(Number(years))}
              />
            ) : null}
            {suggestion.every && suggestion.rule.note ? <p className={styles.note}>{suggestion.rule.note}</p> : null}
            <Button
              block
              onClick={() => {
                put(suggestion.date, true);
                focusCard();
              }}
            >
              <Icon name="check" />
              {s.use}
            </Button>
          </>
        ),
    };
  }

  return (
    <div className={styles.next}>
      {next ? <input type="hidden" name="has_next" value="on" /> : null}
      {accepted ? <input type="hidden" name="next_suggested" value="on" /> : null}
      <div aria-live="polite">
        {content ? (
          <div ref={card} key={content.key} tabIndex={-1} className={`${styles.card} enter`} data-tone={content.tone}>
            {content.body}
          </div>
        ) : null}
      </div>
      <div hidden={!writing} className={`${styles.field} enter`}>
        <FormField id={id} label={<OptionalLabel>{t.nextDue}</OptionalLabel>} hint={hint} error={error}>
          {(control) => (
            <DatePicker
              key={picker}
              {...control}
              name="next_due"
              min="1900-01-01"
              max={`${Number(today.slice(0, 4)) + 10}-12-31`}
              today={today}
              defaultValue={next}
              clearable
              onValueChange={(value) => {
                setNext(value);
                setAccepted(false);
              }}
            />
          )}
        </FormField>
      </div>
      {writing ? null : (
        <button type="button" className={phrase.more} onClick={write}>
          <Icon name={next ? "pencil" : "calendarPlus"} />
          {next ? s.changeDate : suggestion.kind === "date" ? s.otherDate : s.writeDate}
        </button>
      )}
    </div>
  );
}

function Line({ icon, kicker, title, big = false, children }: { icon: IconName; kicker?: string; title: string; big?: boolean; children: ReactNode }) {
  return (
    <div className={styles.line}>
      <Icon name={icon} />
      <p>
        {kicker ? <span className={styles.kicker}>{kicker}</span> : null}
        <b className={big ? styles.date : styles.title}>{title}</b>
        {children}
      </p>
    </div>
  );
}
