"use client";

import { useId, useState, useTransition } from "react";
import { Alert, Block, FormField } from "@/design-system/patterns";
import { Button, Input, RadioGroup, Select } from "@/design-system/primitives";
import { OptionalLabel } from "@/features/animals/KindFields";
import { Sheet as Window, SheetFoot } from "@/features/documents/Sheet";
import { formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { correctDose, type DoseResult, markDose } from "./actions";
import type { TodayDose } from "./model";
import styles from "./DoseSheet.module.css";

const REASONS = ["refused", "forgot", "vomited", "other"] as const;

/** Horas cada 5 minutos para «Corregir» (el control de hora nativo está vetado). */
const TIME_OPTIONS = Array.from({ length: 288 }, (_, n) => {
  const value = `${String(Math.floor(n / 12)).padStart(2, "0")}:${String((n % 12) * 5).padStart(2, "0")}`;
  return { value, label: formatTime(value) };
});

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

/** Hojas «Marcar», «Omitir» y «Corregir», y la ventana «ya registrada». Una sola ventana. */
export function DoseSheet({
  sheet,
  what,
  onClose,
  onDone,
  onSheet,
}: {
  sheet: Sheet;
  what: (dose: TodayDose) => string;
  onClose: () => void;
  onDone: (text: string, undo?: string) => void;
  onSheet: (sheet: Sheet) => void;
}) {
  const t = getMessages().agenda;
  const reasonsText = getMessages().treatments.detail.skipReasons;
  const uid = useId();
  const [pending, run] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"given" | "skipped" | "pending">("given");
  const [seen, setSeen] = useState<Sheet>(null);

  // Hoja nueva: el estado se fija ANTES de pintar, para que los radios nazcan con él.
  if (sheet !== seen) {
    setSeen(sheet);
    setError(null);
    if (sheet) setStatus(sheet.dose.status === "skipped" ? "skipped" : "given");
  }

  const submit = (formData: FormData) => {
    if (!sheet) return;
    const dose = sheet.dose;
    const reason = String(formData.get("reason") ?? "") || null;
    const note = String(formData.get("note") ?? "");
    run(async () => {
      setError(null);
      let result: DoseResult;
      let text: string;
      let undo: string | undefined;
      if (sheet.kind === "skip") {
        result = await markDose({ doseId: dose.id, status: "skipped", skipReason: reason, note });
        text = t.toastSkipped(what(dose));
        undo = dose.id;
      } else if (sheet.kind === "mark") {
        result = await markDose({ doseId: dose.id, status: "given" });
        text = t.toastGiven(what(dose));
        undo = dose.id;
      } else if (sheet.kind === "already") {
        result = await markDose({ doseId: dose.id, status: "given", extra: true });
        text = t.toastExtra;
      } else {
        const choice = String(formData.get("status") ?? "given") as "given" | "skipped" | "pending";
        result = await correctDose({
          doseId: dose.id,
          status: choice,
          date: dose.date,
          time: String(formData.get("time") ?? ""),
          timeZone: dose.timeZone,
          skipReason: reason,
          note,
        });
        text = choice === "pending" ? t.toastUndone : t.toastCorrected;
      }
      if (result.ok) {
        onClose();
        onDone(text, undo);
      } else if ("already" in result) onSheet({ kind: "already", dose, givenTime: result.already.givenAt });
      else setError(result.message);
    });
  };

  // Mientras la ventana se va, sigue mostrando la toma.
  const [last, setLast] = useState<Sheet>(null);
  if (sheet && sheet !== last) setLast(sheet);
  const dose = last?.dose;
  const kind = last?.kind;
  const title =
    kind === "mark" && dose
      ? t.markSheet.title(formatTime(dose.time))
      : kind === "skip" && dose
      ? t.skipSheet.title(formatTime(dose.time))
      : kind === "correct" && dose
        ? t.correctSheet.title(formatTime(dose.time))
        : t.already.title;
  const reasonGroup = (
    <RadioGroup
      id={`${uid}reason`}
      name="reason"
      legend={<OptionalLabel>{t.skipSheet.reason}</OptionalLabel>}
      appearance="chips"
      options={REASONS.map((value) => ({ value, label: reasonsText[value].charAt(0).toUpperCase() + reasonsText[value].slice(1) }))}
      defaultValue={dose?.skipReason ?? undefined}
    />
  );

  return (
    <Window
      open={sheet !== null}
      title={title}
      kicker={dose ? what(dose) : undefined}
      icon={kind === "skip" ? "ban" : kind === "correct" ? "pencil" : "pill"}
      locked={pending}
      onClose={onClose}
    >
      {dose ? (
        <form key={`${dose.id}-${kind}`} id={`${uid}form`} action={submit} noValidate>
          <Block tone="tint">
            {kind === "mark" ? (
              <p>{t.markSheet.text}</p>
            ) : kind === "skip" ? (
              <>
                <p>{t.skipSheet.text(what(dose))}</p>
                {reasonGroup}
                <FormField id={`${uid}note`} label={<OptionalLabel>{t.skipSheet.note}</OptionalLabel>}>
                  {(control) => <Input {...control} name="note" maxLength={500} autoComplete="off" placeholder={t.skipSheet.notePlaceholder} />}
                </FormField>
              </>
            ) : kind === "correct" ? (
              <>
                <RadioGroup
                  id={`${uid}status`}
                  name="status"
                  legend={t.correctSheet.what}
                  appearance="chips"
                  options={
                    dose.extra
                      ? [{ value: "given", label: t.correctSheet.given }]
                      : [
                          { value: "given", label: t.correctSheet.given },
                          { value: "skipped", label: t.correctSheet.skipped },
                          { value: "pending", label: t.correctSheet.pending },
                        ]
                  }
                  defaultValue={status}
                  onValueChange={(value) => setStatus(value as typeof status)}
                />
                {status === "given" ? (
                  <FormField id={`${uid}time`} label={t.correctSheet.time}>
                    {(control) => <Select {...control} name="time" options={TIME_OPTIONS} defaultValue={roundTo5(dose.givenTime ?? dose.time)} />}
                  </FormField>
                ) : status === "skipped" ? (
                  reasonGroup
                ) : null}
                <p className={styles.hint}>{t.correctSheet.history}</p>
              </>
            ) : (
              <p>
                {t.already.text(
                  `${what(dose)}, ${formatTime(dose.time)}`,
                  last?.givenTime ? t.givenAt(formatTime(localTime(last.givenTime, dose.timeZone))).toLowerCase() : t.skipped(null).toLowerCase(),
                )}
              </p>
            )}
            {error ? <Alert tone="danger" announce="polite" title={error} /> : null}
          </Block>
          <SheetFoot>
            {kind === "mark" ? (
              <Button variant="ghost" disabled={pending} onClick={() => onSheet({ kind: "skip", dose })}>
                {t.skip}
              </Button>
            ) : (
              <Button variant="ghost" data-leaves="" disabled={pending} onClick={onClose}>
                {kind === "already" ? t.already.keep : getMessages().ui.cancel}
              </Button>
            )}
            <Button type="submit" form={`${uid}form`} loading={pending} loadingLabel={t.working}>
              {kind === "mark" ? t.given : kind === "skip" ? t.skipSheet.confirm : kind === "correct" ? t.correctSheet.confirm : t.already.extra}
            </Button>
          </SheetFoot>
        </form>
      ) : null}
    </Window>
  );
}

const roundTo5 = (time: string) => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const minutes = Math.min(h * 60 + Math.round(m / 5) * 5, 23 * 60 + 55);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

const localTime = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(instant));
