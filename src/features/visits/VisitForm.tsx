"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, type SubmitEvent, useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Alert, FormField } from "@/design-system/patterns";
import { Button, DatePicker, Input, RadioGroup, Select } from "@/design-system/primitives";
import type { ConsultSource } from "@/features/consults/actions";
import { consultHref } from "@/features/consults/consult-view";
import { ConsultForm } from "@/features/consults/ConsultForm";
import { OptionalLabel } from "@/features/animals/KindFields";
import { SheetFoot } from "@/features/documents/Sheet";
import { FormMessage } from "@/features/forms/FormMessage";
import { Extras, Phrase } from "@/features/forms/Phrase";
import phrase from "@/features/forms/Phrase.module.css";
import { VetPanel } from "@/features/forms/PhrasePanels";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { formatTime } from "@/features/treatments/format";
import { addDays } from "@/features/treatments/schemas";
import { VetNames } from "@/features/vets/VetField";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages, locale } from "@/i18n";
import type { Appointment, VisitReason } from "@/server/appointments";
import type { Veterinarian } from "@/server/veterinarians";
import { changeAppointment, scheduleAppointment, type VisitProblem } from "./actions";
import { QuestionList } from "./QuestionList";
import { MAX_DAYS_AHEAD, MAX_LINE, visitHref, VISIT_REASONS } from "./visit-view";
import styles from "./Visits.module.css";

/** Cada media hora, de 7:00 a 20:30. */
const TIMES = Array.from({ length: 28 }, (_, index) => `${String(7 + (index >> 1)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`);

/** Las que más se usan, con un toque. */
const USUAL_TIMES = ["09:00", "10:00", "11:00", "12:00", "16:00", "17:00", "18:00", "19:00"];

const civil = (iso: string) => new Date(`${iso}T00:00:00Z`);
const longDay = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortWeekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
/** «el sábado 2 de enero», y el año si es otro. */
function visitDay(day: string, today: string): string {
  const year = day.slice(0, 4);
  return getMessages().phrase.onDay(`${longDay.format(civil(day)).replace(",", "")}${year === today.slice(0, 4) ? "" : ` de ${year}`}`);
}

type VisitFormProps = {
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  vets: readonly Veterinarian[];
  /** Está en una ventana que muestra otra cosa: tampoco se ve su botón. */
  hidden?: boolean;
  /** Al final del formulario. */
  children?: ReactNode;
} & (
  | {
      /** Agendar una nueva: con sus preguntas y su veterinario habitual. */
      animalId: string;
      initial?: {
        reason?: VisitReason;
        detail?: string;
        /** Lo que marcó para preguntar; se puede quitar o cambiar. */
        questions?: readonly string[];
        /** La consulta de la que sale, y quién los atendió. */
        consult?: { id: string; vet: string | null };
      };
      visit?: undefined;
      onSaved?: () => void;
    }
  | {
      /** Cambiar una pendiente. */
      visit: Appointment;
      onSaved: () => void;
    }
);

/**
 * Agendar o cambiar una cita. Al agendar se pasa a la página de la cita; Next
 * conserva montada esta pantalla, así que al irse vuelve a empezar de cero.
 */
export function VisitForm(props: VisitFormProps) {
  const [session, setSession] = useState(0);
  const saved = useRef(false);
  useLayoutEffect(
    () => () => {
      if (!saved.current) return;
      saved.current = false;
      setSession((value) => value + 1);
    },
    [],
  );
  return (
    <Fields
      key={session}
      {...props}
      markSaved={() => {
        saved.current = true;
      }}
    />
  );
}

function Fields({ markSaved, ...props }: VisitFormProps & { markSaved: () => void }) {
  const { today, vets, hidden = false, onSaved, visit, children } = props;
  const t = getMessages().visits;
  const id = useId();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [saving, run] = useTransition();
  /** Ya se agendó y se está cambiando de página: no se puede agendar dos veces. */
  const [leaving, setLeaving] = useState(false);
  const pending = saving || leaving;
  const [problem, setProblem] = useState<(VisitProblem & { status: "error" }) | { status: "idle"; fieldErrors?: undefined }>({ status: "idle" });
  const offered = visit ? undefined : props.initial?.questions;
  const [questions, setQuestions] = useState<readonly string[]>(offered ?? []);
  /** Next conserva esta pantalla: si marcó otras mientras tanto, cambian esas y se queda lo que escribió. */
  const [known, setKnown] = useState(offered);
  if (!pending && offered && offered.join("\n") !== known?.join("\n")) {
    setKnown(offered);
    setQuestions((list) => [
      ...list.filter((question) => offered.includes(question) || !known?.includes(question)),
      ...offered.filter((question) => !known?.includes(question) && !list.includes(question)),
    ]);
  }
  useFocusResult(formRef, problem);

  const first = visit
    ? { reason: visit.reason, detail: visit.detail ?? "", vet: visit.veterinarian ?? "" }
    : {
        reason: props.initial?.reason ?? "checkup",
        detail: props.initial?.detail ?? "",
        vet: props.initial?.consult?.vet ?? vets.find((vet) => vet.animalIds.includes(props.animalId))?.name ?? "",
      };

  const [reason, setReason] = useState<VisitReason>(first.reason);
  const [time, setTime] = useState(visit?.time ?? "");
  const [vet, setVet] = useState(first.vet);
  /** El calendario guarda su propio valor: cambia al elegir en la tira. */
  const [picker, setPicker] = useState(0);
  /** Al agendar se acepta un día que ya pasó: entonces no es una cita, es una consulta. */
  const [day, setDay] = useState(visit?.date ?? "");
  const past = !visit && day !== "" && day < today;
  const [direct, setDirect] = useState<{ source: ConsultSource; vet: string } | null>(null);
  const [telling, setTelling] = useState(false);
  const go = (href: string) => {
    onSaved?.();
    markSaved();
    setLeaving(true);
    router.push(href);
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (past) {
      const text = (name: string) => String(data.get(name) ?? "");
      setDirect({ source: { animalId: props.animalId, day, reason: text("reason"), detail: text("detail") }, vet: text("vet") });
      setTelling(true);
      return;
    }
    run(async () => {
      const result: { ok: true; id?: string } | VisitProblem = await (visit ? changeAppointment(visit.id, visit.date, data) : scheduleAppointment(props.animalId, data)).catch(
        (): VisitProblem => ({ ok: false, message: t.errors.unexpected }),
      );
      if (!result.ok) return setProblem({ ...result, status: "error" });
      if (visit || !result.id) return onSaved?.();
      go(`${visitHref({ animalId: props.animalId, id: result.id })}?aviso=agendada`);
    });
  };

  const errors = problem.fieldErrors ?? {};
  const start = visit && visit.date < today ? visit.date : today;
  const last = addDays(today, MAX_DAYS_AHEAD);
  const form = (
    <form ref={formRef} id={id} noValidate className={phrase.form} onSubmit={submit}>
      {!visit && props.initial?.consult ? <input type="hidden" name="from_visit" value={props.initial.consult.id} /> : null}
      {problem.status === "error" ? <FormMessage state={problem} /> : null}
      <VetNames vets={vets}>
        <Phrase
          problem={problem}
          words={[
            t.phrase.start,
            {
              key: "reason",
              icon: "firstAid",
              label: t.form.reason,
              text: t.reasons[reason].toLowerCase(),
              quick: true,
              panel: (
                <RadioGroup
                  id={`${id}reason`}
                  name="reason"
                  legend={t.form.reason}
                  appearance="chips"
                  defaultValue={reason}
                  onValueChange={(value) => setReason(VISIT_REASONS.find((item) => item === value) ?? "checkup")}
                  options={VISIT_REASONS.map((value) => ({ value, label: t.reasons[value] }))}
                />
              ),
            },
            {
              key: "day",
              icon: "calendar",
              label: t.form.day,
              text: day ? visitDay(day, today) : t.phrase.whichDay,
              missing: !day,
              invalid: !past && errors.day !== undefined,
              panel: (finish) => (
                <>
                  <h3 className={phrase.question}>{t.form.day}</h3>
                  <ul role="list" className={styles.strip}>
                    {Array.from({ length: 12 }, (_, index) => addDays(start, index)).map((date) => (
                      <li key={date}>
                        <button
                          type="button"
                          className={styles.stripDay}
                          aria-pressed={day === date}
                          onClick={() => {
                            setDay(date);
                            setPicker((count) => count + 1);
                            finish();
                          }}
                        >
                          <span className="visuallyHidden">{longDay.format(civil(date))}</span>
                          <span aria-hidden="true">{shortWeekday.format(civil(date)).replace(".", "")}</span>
                          <b aria-hidden="true">{Number(date.slice(8))}</b>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <FormField id={`${id}day`} label={t.phrase.otherDay} hint={past ? t.form.pastDay : undefined} error={past ? undefined : errors.day} required>
                    {(control) => (
                      <DatePicker key={picker} {...control} name="day" min={visit ? today : "1900-01-01"} max={last} today={today} defaultValue={day || undefined} onValueChange={setDay} />
                    )}
                  </FormField>
                </>
              ),
            },
            {
              key: "time",
              icon: "clock",
              label: t.form.time,
              text: time ? t.phrase.at(formatTime(time), time.startsWith("01")) : t.phrase.noTime,
              panel: (finish) => (
                <>
                  <h3 className={phrase.question}>{t.form.time}</h3>
                  <div className={phrase.chips} role="group" aria-label={t.phrase.usualTimes}>
                    {["", ...USUAL_TIMES].map((one) => (
                      <button
                        key={one}
                        type="button"
                        className={phrase.chip}
                        aria-pressed={time === one}
                        onClick={() => {
                          setTime(one);
                          finish();
                        }}
                      >
                        {one ? formatTime(one) : t.form.noTime}
                      </button>
                    ))}
                  </div>
                  <FormField id={`${id}time`} label={t.phrase.otherTime}>
                    {(control) => (
                      <Select
                        {...control}
                        name="time"
                        value={time}
                        onValueChange={setTime}
                        options={[
                          { value: "", label: t.form.noTime },
                          ...[...new Set([...TIMES, ...(visit?.time ? [visit.time] : [])])].sort().map((value) => ({ value, label: formatTime(value) })),
                        ]}
                      />
                    )}
                  </FormField>
                </>
              ),
            },
            t.phrase.with,
            {
              key: "vet",
              icon: "stethoscope",
              label: t.form.vet,
              text: vet.trim() || t.phrase.noVet,
              invalid: errors.vet !== undefined,
              panel: (finish) => (
                <VetPanel
                  id={`${id}vet`}
                  name="vet"
                  label={t.form.vet}
                  placeholder={t.form.vetPlaceholder}
                  hint={visit ? undefined : first.vet && vet === first.vet ? t.form.vetHabitual : t.form.vetNew}
                  value={vet}
                  error={errors.vet}
                  onChange={setVet}
                  finish={finish}
                />
              ),
            },
          ]}
        />
      </VetNames>
      <div hidden={!past} className={`${phrase.extra} enter`}>
        <Alert>{t.form.pastDay}</Alert>
      </div>
      <Extras
        items={[
          {
            key: "detail",
            label: t.phrase.addDetail,
            shown: Boolean(first.detail) || errors.detail !== undefined,
            content: (
              <FormField id={`${id}detail`} label={<OptionalLabel>{t.form.detail}</OptionalLabel>} error={errors.detail}>
                {(control) => (
                  <Input {...control} name="detail" autoComplete="off" maxLength={MAX_LINE} placeholder={t.form.detailPlaceholder} defaultValue={first.detail} />
                )}
              </FormField>
            ),
          },
        ]}
      />
      {visit || past ? null : (
        <div className={`${styles.ask} enter`}>
          <QuestionList name="question" label={t.questions.title} error={errors.questions} questions={questions} onChange={setQuestions} />
        </div>
      )}
      {children}
      <SheetFoot hidden={hidden}>
        <Button type="submit" form={id} loading={pending} loadingLabel={visit ? t.changeWindow.submitting : t.form.submitting}>
          {visit ? t.changeWindow.submit : past ? t.form.goOn : t.form.submit}
        </Button>
      </SheetFoot>
    </form>
  );
  if (visit) return form;
  return (
    <>
      {form}
      <PetSheet open={telling} wide petId={props.animalId} art="diary" title={getMessages().consults.form.title} onClose={() => setTelling(false)}>
        {direct ? (
          <ConsultForm
            target={direct.source}
            values={{ vet: direct.vet, questions: [] }}
            vets={vets}
            onSaved={(consultId) => {
              setTelling(false);
              go(`${consultHref({ animalId: props.animalId, id: consultId })}?aviso=guardada`);
            }}
          />
        ) : null}
      </PetSheet>
    </>
  );
}
