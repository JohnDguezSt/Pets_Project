"use client";

import { useId, useState, useTransition } from "react";
import { Alert, FormField } from "@/design-system/patterns";
import { Button, Input, RadioGroup, Select } from "@/design-system/primitives";
import { SheetFoot } from "@/features/documents/Sheet";
import { Boxes } from "@/features/forms/Boxes";
import { Extras } from "@/features/forms/Extras";
import phrase from "@/features/forms/Phrase.module.css";
import { formatTime } from "@/features/treatments/format";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { correctDose, type DoseResult, markDose } from "./actions";
import type { TodayDose } from "./model";
import styles from "./DoseSheet.module.css";

const REASONS = ["refused", "forgot", "vomited", "other"] as const;

/** Horas cada 5 minutos (el control de hora nativo está vetado). */
const TIME_OPTIONS = Array.from({ length: 288 }, (_, n) => {
  const value = `${String(Math.floor(n / 12)).padStart(2, "0")}:${String((n % 12) * 5).padStart(2, "0")}`;
  return { value, label: formatTime(value) };
});

/** `skip` es la misma ventana que `mark`, ya con «No se la di». */
export type Sheet = { kind: "mark" | "skip" | "correct" | "already"; dose: TodayDose; givenTime?: string | null } | null;

/** «Deshacer» dentro del aviso breve. */
export function UndoButton({ doseId, onDone }: { doseId: string; onDone: (text: string) => void }) {
  const t = getMessages().agenda;
  const [pending, run] = useTransition();
  return (
    <button
      type="button"
      className={styles.undo}
      disabled={pending}
      onClick={() =>
        run(async () => {
          const result = await correctDose({ doseId, status: "pending" });
          onDone(result.ok ? t.toastUndone : "message" in result ? result.message : t.errors.unexpected);
        })
      }
    >
      {t.undo}
    </button>
  );
}

/** Lo que pasó con una toma: se la dio (ahora o a otra hora), no se la dio, o todavía no. */
type Answer = "now" | "given" | "skipped" | "pending";

/** Decir qué pasó con una toma, corregirla, o avisar que alguien ya la registró. Una sola ventana. */
export function DoseSheet({
  sheet,
  petName,
  onClose,
  onDone,
  onSheet,
}: {
  sheet: Sheet;
  petName: (dose: TodayDose) => string;
  onClose: () => void;
  onDone: (text: string, undo?: string) => void;
  onSheet: (sheet: Sheet) => void;
}) {
  const t = getMessages().agenda;
  const d = t.doseSheet;
  const uid = useId();
  const [pending, run] = useTransition();
  // Mientras la ventana se va, sigue mostrando la toma.
  const [last, setLast] = useState<Sheet>(null);
  if (sheet && sheet !== last) setLast(sheet);
  const dose = last?.dose;
  const close = () => {
    if (!pending) onClose();
  };
  const finish = (result: DoseResult, text: string, undo?: string) => {
    if (result.ok) {
      onClose();
      onDone(text, undo);
    } else if ("already" in result && dose) onSheet({ kind: "already", dose, givenTime: result.already.givenAt });
    return "message" in result ? result.message : null;
  };

  return (
    <PetSheet
      open={sheet !== null}
      sceneSmall
      petId={dose?.animalId}
      art="treatment"
      title={last?.kind === "correct" ? d.correctTitle : dose ? d.title(petName(dose)) : ""}
      locked={pending}
      onClose={close}
    >
      {!last || !dose ? null : last.kind === "already" ? (
        <Already key={`${dose.id}already`} dose={dose} givenTime={last.givenTime} pending={pending} run={run} onKeep={onClose} onFinish={(result) => finish(result, t.toastExtra)} />
      ) : (
        <Ask
          key={`${dose.id}${last.kind}`}
          id={uid}
          dose={dose}
          kind={last.kind}
          pending={pending}
          run={run}
          onFinish={(result, answer) => {
            const what = `${dose.medication} · ${petName(dose)}`;
            if (last.kind === "correct") return finish(result, answer === "pending" ? t.toastUndone : t.toastCorrected);
            return finish(result, answer === "skipped" ? t.toastSkipped(what) : t.toastGiven(what), dose.id);
          }}
        />
      )}
    </PetSheet>
  );
}

function Ask({
  id,
  dose,
  kind,
  pending,
  run,
  onFinish,
}: {
  id: string;
  dose: TodayDose;
  kind: "mark" | "skip" | "correct";
  pending: boolean;
  run: (work: () => Promise<void>) => void;
  /** Devuelve lo que hay que decir si no se guardó. */
  onFinish: (result: DoseResult, answer: Answer) => string | null;
}) {
  const t = getMessages().agenda;
  const d = t.doseSheet;
  const correcting = kind === "correct";
  const [answer, setAnswer] = useState<Answer>(correcting ? (dose.status === "skipped" ? "skipped" : "given") : kind === "skip" ? "skipped" : "now");
  const [reason, setReason] = useState<string>(dose.skipReason ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = (formData: FormData) =>
    run(async () => {
      setError(null);
      const given = answer === "given" ? { date: dose.date, scheduled: dose.time, timeZone: dose.timeZone, time: String(formData.get("time") ?? "") } : undefined;
      const more = { doseId: dose.id, skipReason: reason || null, note: String(formData.get("note") ?? ""), given };
      const result = correcting
        ? await correctDose({ ...more, status: answer === "now" ? "given" : answer })
        : await markDose({ ...more, status: answer === "skipped" ? "skipped" : "given" });
      setError(onFinish(result, answer));
    });

  const options = correcting
    ? [
        { value: "given", label: d.given, icon: "check" as const },
        // Una dosis extra solo cambia de hora.
        ...(dose.extra
          ? []
          : [
              { value: "skipped", label: d.no, icon: "x" as const },
              { value: "pending", label: d.pending, icon: "undo" as const },
            ]),
      ]
    : [
        { value: "now", label: d.now, icon: "check" as const },
        { value: "given", label: d.other, icon: "clock" as const },
        { value: "skipped", label: d.no, icon: "x" as const },
      ];
  const question = correcting ? d.past : d.ask;

  return (
    <form id={`${id}form`} action={submit} className={phrase.form} noValidate>
      <div className={styles.when}>
        <p className={styles.hour}>{formatTime(dose.time)}</p>
        <p className={styles.what}>{d.what(dose.medication, dose.dose)}</p>
      </div>
      <Boxes
        boxes={[
          {
            key: "answer",
            icon: "pill",
            label: question,
            text: options.find((option) => option.value === answer)?.label ?? "",
            open: true,
            panel: (
              <RadioGroup
                id={`${id}answer`}
                name="answer"
                legend={<span className="visuallyHidden">{question}</span>}
                appearance="boxes"
                columns={1}
                options={options}
                defaultValue={answer}
                onValueChange={(value) => setAnswer(value as Answer)}
              />
            ),
          },
          answer === "given"
            ? {
                key: "time",
                icon: "clock",
                label: d.time,
                text: d.time,
                open: true,
                panel: (
                  <FormField id={`${id}time`} label={<span className="visuallyHidden">{d.time}</span>}>
                    {(control) => <Select {...control} name="time" options={TIME_OPTIONS} defaultValue={roundTo5(dose.givenTime ?? dose.time)} />}
                  </FormField>
                ),
              }
            : null,
          answer === "skipped"
            ? {
                key: "reason",
                icon: "circleHelp",
                label: d.reason,
                text: reason,
                open: true,
                optional: true,
                panel: (
                  <RadioGroup
                    id={`${id}reason`}
                    name="reason"
                    legend={<span className="visuallyHidden">{d.reason}</span>}
                    appearance="boxes"
                    options={REASONS.map((value) => ({ value, label: d.reasons[value] }))}
                    defaultValue={reason || undefined}
                    onValueChange={setReason}
                  />
                ),
              }
            : null,
        ]}
      />
      {answer === "skipped" ? (
        <Extras
          items={[
            {
              key: "note",
              label: d.note,
              content: (
                <FormField id={`${id}note`} label={d.noteLabel}>
                  {(control) => <Input {...control} name="note" maxLength={500} autoComplete="off" placeholder={d.notePlaceholder} />}
                </FormField>
              ),
            },
          ]}
        />
      ) : null}
      {correcting ? <p className={phrase.note}>{d.history}</p> : null}
      {error ? <Alert tone="danger" announce="polite" title={error} /> : null}
      <SheetFoot>
        <Button type="submit" block form={`${id}form`} loading={pending} loadingLabel={t.working}>
          {correcting ? d.saveChange : d.save}
        </Button>
      </SheetFoot>
    </form>
  );
}

function Already({
  dose,
  givenTime,
  pending,
  run,
  onKeep,
  onFinish,
}: {
  dose: TodayDose;
  givenTime?: string | null;
  pending: boolean;
  run: (work: () => Promise<void>) => void;
  onKeep: () => void;
  onFinish: (result: DoseResult) => string | null;
}) {
  const t = getMessages().agenda;
  const d = t.doseSheet;
  const [error, setError] = useState<string | null>(null);
  return (
    <div className={phrase.form}>
      <div className={`${phrase.panel} ${styles.when}`}>
        <p className={styles.what}>{d.already(dose.medication, formatTime(dose.time))}</p>
        <p className={styles.what}>{givenTime ? d.alreadyGiven : d.alreadySkipped}</p>
        {givenTime ? <p className={styles.hour}>{formatTime(localTime(givenTime, dose.timeZone))}</p> : null}
      </div>
      <p className={styles.ask}>{d.alreadyAsk}</p>
      {error ? <Alert tone="danger" announce="polite" title={error} /> : null}
      <SheetFoot>
        <Button
          variant="ghost"
          loading={pending}
          loadingLabel={t.working}
          onClick={() =>
            run(async () => {
              setError(null);
              setError(onFinish(await markDose({ doseId: dose.id, status: "given", extra: true })));
            })
          }
        >
          {d.extra}
        </Button>
        <Button disabled={pending} onClick={onKeep}>
          {d.keep}
        </Button>
      </SheetFoot>
    </div>
  );
}

const roundTo5 = (time: string) => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const minutes = Math.min(h * 60 + Math.round(m / 5) * 5, 23 * 60 + 55);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

const localTime = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(instant));
