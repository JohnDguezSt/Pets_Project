"use client";

import { Fragment, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, SwapMotion } from "@/design-system/patterns";
import type { TodayDose } from "@/features/agenda/model";
import { detailHead } from "@/features/animals/DetailPage";
import { FormButton } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import { formatDayMonth, formatDayMonthShort, formatDayShort, formatTime } from "./format";
import { useDoses } from "./useDoses";
import styles from "./DoseBoard.module.css";

/** Días que se ven a la vez. */
const PAGE = 7;
/** Con más tomas que estas, la barra ya no se divide. */
const MAX_SEGMENTS = 63;

type State = "given" | "skipped" | "now" | "pending" | "cancelled";
const ICONS = { given: "check", skipped: "x", now: "clock", pending: null, cancelled: null } as const;

/** La que toca: la más cercana a este momento entre las que ya se pueden marcar. */
const nextDose = (doses: readonly TodayDose[]) => doses.findLast((dose) => dose.canMark && !dose.extra);

/** El avance, toma por toma. */
export function DoseBar({ doses, given, total }: { doses: readonly TodayDose[]; given: number; total: number }) {
  const planned = doses.filter((dose) => !dose.extra && dose.status !== "cancelled");
  if (planned.length > MAX_SEGMENTS)
    return (
      <span className={styles.line} aria-hidden="true">
        <span style={{ inlineSize: `${total === 0 ? 0 : (given / total) * 100}%` }} />
      </span>
    );
  return (
    <span className={styles.segments} aria-hidden="true">
      {planned.map((dose) => (
        <i key={dose.id} data-state={dose.status} />
      ))}
    </span>
  );
}

/** «Dar la de las 14:00», en el panel. */
export function GiveNext({ doses, animalName, today }: { doses: readonly TodayDose[]; animalName: string; today: string }) {
  const t = getMessages().treatments.detail.board;
  const { give, pending, error, element } = useDoses(animalName);
  const next = nextDose(doses);
  return (
    <>
      {next ? (
        <FormButton look="solid" busy={pending} pendingLabel={getMessages().agenda.working} onClick={() => give(next)}>
          <Icon name="check" />
          {t.give(formatTime(next.time), next.date === today ? null : formatDayMonthShort(next.date))}
        </FormButton>
      ) : null}
      {error ? <Alert tone="danger" announce="polite" title={error} /> : null}
      {element}
    </>
  );
}

/** «Su semana»: una columna por día y un renglón por hora. Se marcan, omiten y corrigen ahí mismo. */
export function DoseBoard({ doses, animalName, today }: { doses: readonly TodayDose[]; animalName: string; today: string }) {
  const t = getMessages().treatments.detail;
  const { open, element } = useDoses(animalName);
  const next = nextDose(doses);
  const days = [...new Set(doses.map((dose) => dose.date))].sort();
  const pages = Math.max(Math.ceil(days.length / PAGE), 1);
  // Empieza en los días de hoy (o en los últimos, si ya terminó).
  const [page, setPage] = useState(() => {
    const index = days.findIndex((date) => date >= today);
    return index === -1 ? pages - 1 : Math.floor(index / PAGE);
  });
  const shown = days.slice(page * PAGE, (page + 1) * PAGE);
  const visible = doses.filter((dose) => shown.includes(dose.date));
  const planned = visible.filter((dose) => !dose.extra);
  const extras = visible.filter((dose) => dose.extra);
  const times = [...new Set(planned.map((dose) => dose.time))].sort();

  const stateOf = (dose: TodayDose): State => (dose.id === next?.id ? "now" : dose.status);
  const labelOf = (dose: TodayDose) => {
    const state = stateOf(dose);
    const text =
      state === "given"
        ? t.doseStatus.given(dose.givenTime ? formatTime(dose.givenTime) : "")
        : state === "skipped" && dose.skipReason
          ? `${t.doseStatus.skipped}, ${t.skipReasons[dose.skipReason]}`
          : t.board.states[state];
    return `${formatDayMonth(dose.date)}, ${formatTime(dose.time)}: ${text.trim().toLowerCase()}`;
  };
  const cell = (dose: TodayDose) => {
    const state = stateOf(dose);
    const icon = ICONS[state] ? <Icon name={ICONS[state]} /> : null;
    return dose.canMark || dose.canCorrect ? (
      <button type="button" className={styles.dose} data-state={state} aria-haspopup="dialog" aria-label={labelOf(dose)} onClick={() => open(dose)}>
        {icon}
      </button>
    ) : (
      <span role="img" className={styles.dose} data-state={state} aria-label={labelOf(dose)}>
        {icon}
      </span>
    );
  };
  const legend = (["given", "skipped", "now", "pending", "cancelled"] as const).filter(
    (state) => state !== "cancelled" || planned.some((dose) => dose.status === "cancelled"),
  );

  return (
    <>
      <div className={detailHead}>
        <h2 id="week-title">{t.board.week}</h2>
        {doses.some((dose) => dose.canMark || dose.canCorrect) ? <p>{t.board.hint}</p> : null}
      </div>
      {pages > 1 ? (
        <div className={styles.pager}>
          <button type="button" className={styles.round} aria-label={t.board.previous} disabled={page === 0} onClick={() => setPage(page - 1)}>
            <Icon name="chevronLeft" />
          </button>
          <span aria-live="polite">
            {formatDayMonthShort(shown[0]!)} – {formatDayMonthShort(shown.at(-1)!)}
          </span>
          <button
            type="button"
            className={styles.round}
            aria-label={t.board.next}
            disabled={page === pages - 1}
            onClick={() => setPage(page + 1)}
          >
            <Icon name="chevronRight" />
          </button>
        </div>
      ) : null}
      <SwapMotion key={page}>
        <div className={styles.grid} role="group" aria-label={t.doses}>
          <span />
          {Array.from({ length: PAGE }, (_, index) => {
            const date = shown[index];
            return date ? (
              <b key={date} className={styles.day} data-today={date === today || undefined}>
                {date === today ? t.today : formatDayShort(date).split(" ")[0]}
                <span>{Number(date.slice(8))}</span>
              </b>
            ) : (
              <span key={index} />
            );
          })}
          {times.map((time) => (
            <Fragment key={time}>
              <span className={styles.time}>{formatTime(time)}</span>
              {Array.from({ length: PAGE }, (_, index) => {
                const dose = planned.find((item) => item.time === time && item.date === shown[index]);
                return <Fragment key={index}>{dose ? cell(dose) : <span />}</Fragment>;
              })}
            </Fragment>
          ))}
        </div>
        {extras.length > 0 ? (
          <div className={styles.extras}>
            <b>{t.extra}</b>
            <ul role="list">
              {extras.map((dose) => (
                <li key={dose.id}>
                  {cell(dose)}
                  {formatDayMonthShort(dose.date)}, {formatTime(dose.time)}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </SwapMotion>
      <ul role="list" className={styles.legend} aria-hidden="true">
        {legend.map((state) => (
          <li key={state}>
            <span className={styles.dose} data-state={state}>
              {ICONS[state] ? <Icon name={ICONS[state]} /> : null}
            </span>
            {t.board.states[state]}
          </li>
        ))}
      </ul>
      {element}
    </>
  );
}
