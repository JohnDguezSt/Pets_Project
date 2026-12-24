"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, SwapMotion, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { markDose } from "@/features/agenda/actions";
import { DoseSheet, type Sheet, UndoButton } from "@/features/agenda/DoseSheet";
import type { TodayDose } from "@/features/agenda/model";
import { getMessages } from "@/i18n";
import { formatDayShort, formatTime } from "./format";
import styles from "./DoseBoard.module.css";

/** Días que se ven a la vez. */
const PAGE = 7;

/**
 * Tomas de un tratamiento por día, en escritorio. Se marcan, omiten y corrigen
 * aquí mismo, con las mismas hojas y reglas que la Agenda.
 */
export function DoseBoard({
  doses,
  animalName,
  today,
  given,
  total,
}: {
  doses: readonly TodayDose[];
  animalName: string;
  today: string;
  given: number;
  total: number;
}) {
  const t = getMessages().treatments.detail;
  const agenda = getMessages().agenda;
  const { toast, notify: show } = useToast();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [pending, run] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const byDay = new Map<string, TodayDose[]>();
  for (const dose of doses) byDay.set(dose.date, [...(byDay.get(dose.date) ?? []), dose]);
  const days = [...byDay.entries()];
  const pages = Math.max(Math.ceil(days.length / PAGE), 1);
  // Empieza en los días de hoy (o en los últimos, si ya terminó).
  const [page, setPage] = useState(() => {
    const index = days.findIndex(([date]) => date >= today);
    return index === -1 ? pages - 1 : Math.floor(index / PAGE);
  });
  const shown = days.slice(page * PAGE, (page + 1) * PAGE);

  // La que toca: la más cercana a este momento entre las que ya se pueden marcar.
  const next = doses.findLast((dose) => dose.canMark);
  const actionable = doses.some((dose) => dose.canMark || dose.canCorrect);

  const what = (dose: TodayDose) => `${dose.medication} · ${animalName}`;
  const notify = (text: string, undo?: string) =>
    show(
      <>
        <span>{text}</span>
        {undo ? <UndoButton doseId={undo} onDone={notify} /> : null}
      </>,
    );
  const give = (dose: TodayDose) =>
    run(async () => {
      setError(null);
      const result = await markDose({ doseId: dose.id, status: "given" });
      if (result.ok) notify(agenda.toastGiven(what(dose)), result.id === dose.id ? dose.id : undefined);
      else if ("already" in result) setSheet({ kind: "already", dose, givenTime: result.already.givenAt });
      else setError(result.message);
    });

  const stateOf = (dose: TodayDose) => {
    if (dose.status === "given") return t.board.done;
    if (dose.status === "pending" && dose.id === next?.id) return t.board.now;
    return t.doseStatus[dose.status];
  };

  return (
    <div className={styles.board}>
      <p className={styles.count}>
        <b>
          {given} {t.board.given(total)}
        </b>{" "}
        {t.board.givenLabel}
      </p>
      <span className={styles.bar} aria-hidden="true">
        <span className={styles.fill} style={{ inlineSize: `${total === 0 ? 0 : Math.round((given / total) * 100)}%` }} />
      </span>

      {pages > 1 ? (
        <div className={styles.pager}>
          <button
            type="button"
            className={styles.round}
            aria-label={t.board.previous}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <Icon name="chevronLeft" />
          </button>
          <span aria-live="polite">
            {formatDayShort(shown[0]![0])} – {formatDayShort(shown.at(-1)![0])}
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
        <ul role="list" className={styles.days}>
          {shown.map(([date, list]) => (
            <li key={date} className={styles.day}>
              <span className={styles.dayName} data-today={date === today || undefined}>
                {date === today ? t.today : formatDayShort(date).split(" ").slice(0, 2).join(" ")}
              </span>
              {list.map((dose) => {
                const content = (
                  <>
                    <b>{formatTime(dose.time)}</b>
                    <span>{dose.extra ? t.board.extra : stateOf(dose)}</span>
                  </>
                );
                const state = dose.id === next?.id ? "now" : dose.status;
                return dose.canMark || dose.canCorrect ? (
                  <button
                    key={dose.id}
                    type="button"
                    className={styles.dose}
                    data-state={state}
                    aria-haspopup="dialog"
                    onClick={() => setSheet({ kind: dose.canMark ? "mark" : "correct", dose })}
                  >
                    {content}
                  </button>
                ) : (
                  <span key={dose.id} className={styles.dose} data-state={state}>
                    {content}
                  </span>
                );
              })}
            </li>
          ))}
        </ul>
      </SwapMotion>

      {error ? <Alert tone="danger" announce="polite" title={error} /> : null}
      {actionable ? (
        <div className={styles.foot}>
          <p className={styles.hint}>{t.board.hint}</p>
          {next ? (
            <Button loading={pending} loadingLabel={agenda.working} onClick={() => give(next)}>
              <Icon name="check" />
              {t.board.give(formatTime(next.time))}
            </Button>
          ) : null}
        </div>
      ) : null}

      <ToastArea toast={toast} />
      <DoseSheet sheet={sheet} what={what} onClose={() => setSheet(null)} onDone={notify} onSheet={setSheet} />
    </div>
  );
}
