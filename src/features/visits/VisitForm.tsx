"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Block, FormField } from "@/design-system/patterns";
import { Button, ButtonLink, DatePicker, Input, RadioGroup, Select } from "@/design-system/primitives";
import type { ConsultSource } from "@/features/consults/actions";
import { consultHref } from "@/features/consults/consult-view";
import { ConsultForm } from "@/features/consults/ConsultForm";
import { OptionalLabel } from "@/features/animals/KindFields";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { FormMessage } from "@/features/forms/FormMessage";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { formatTime } from "@/features/treatments/format";
import { addDays } from "@/features/treatments/schemas";
import { VetField, VetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import type { Appointment, VisitReason } from "@/server/appointments";
import type { Veterinarian } from "@/server/veterinarians";
import { changeAppointment, scheduleAppointment, type VisitProblem } from "./actions";
import { QuestionList } from "./QuestionList";
import { MAX_DAYS_AHEAD, MAX_LINE, visitHref, VISIT_REASONS } from "./visit-view";
import styles from "./Visits.module.css";

/** Cada media hora, de 7:00 a 20:30. */
const TIMES = Array.from({ length: 28 }, (_, index) => `${String(7 + (index >> 1)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`);

type VisitFormProps = {
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  vets: readonly Veterinarian[];
  /** `block`: los campos en su bloque de color. `tabs`: el bloque lo pone quien lo usa. */
  look?: "block" | "tabs";
  cancel: string | (() => void);
  /** Está en una pestaña que no se ve: tampoco se ven sus botones. */
  hidden?: boolean;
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
  const { today, vets, look = "block", cancel, hidden = false, onSaved, visit } = props;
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
  const fields = (
    <div className={styles.fields}>
      <div className={styles.full}>
        <RadioGroup
          id={`${id}reason`}
          name="reason"
          legend={t.form.reason}
          appearance="chips"
          defaultValue={first.reason}
          options={VISIT_REASONS.map((value) => ({ value, label: t.reasons[value] }))}
        />
      </div>
      <FormField id={`${id}day`} label={t.form.day} hint={past ? t.form.pastDay : undefined} error={past ? undefined : errors.day} required>
        {(control) => (
          <DatePicker {...control} name="day" min={visit ? today : "1900-01-01"} max={addDays(today, MAX_DAYS_AHEAD)} today={today} defaultValue={visit?.date} onValueChange={setDay} />
        )}
      </FormField>
      <FormField id={`${id}time`} label={<OptionalLabel>{t.form.time}</OptionalLabel>}>
        {(control) => (
          <Select
            {...control}
            name="time"
            defaultValue={visit?.time ?? ""}
            options={[
              { value: "", label: t.form.noTime },
              ...[...new Set([...TIMES, ...(visit?.time ? [visit.time] : [])])].sort().map((time) => ({ value: time, label: formatTime(time) })),
            ]}
          />
        )}
      </FormField>
      <FormField
        id={`${id}vet`}
        label={<OptionalLabel>{t.form.vet}</OptionalLabel>}
        hint={visit ? undefined : first.vet ? t.form.vetHabitual : t.form.vetNew}
        error={errors.vet}
      >
        {(control) => (
          <VetNames vets={vets}>
            <VetField {...control} name="vet" placeholder={t.form.vetPlaceholder} defaultValue={first.vet} />
          </VetNames>
        )}
      </FormField>
      <FormField id={`${id}detail`} label={<OptionalLabel>{t.form.detail}</OptionalLabel>} error={errors.detail}>
        {(control) => (
          <Input {...control} name="detail" autoComplete="off" maxLength={MAX_LINE} placeholder={t.form.detailPlaceholder} defaultValue={first.detail} />
        )}
      </FormField>
      {visit || past ? null : (
        <div className={`${styles.full} enter`}>
          <QuestionList
            name="question"
            label={<OptionalLabel>{t.questions.title}</OptionalLabel>}
            error={errors.questions}
            questions={questions}
            onChange={setQuestions}
          />
        </div>
      )}
    </div>
  );

  const form = (
    <form ref={formRef} id={id} noValidate className={styles.form} onSubmit={submit}>
      {!visit && props.initial?.consult ? <input type="hidden" name="from_visit" value={props.initial.consult.id} /> : null}
      {problem.status === "error" ? <FormMessage state={problem} /> : null}
      {look === "block" ? <Block tone="tint">{fields}</Block> : fields}
      <SheetFoot hidden={hidden}>
        {typeof cancel === "string" ? (
          <ButtonLink variant="ghost" href={cancel}>
            {getMessages().ui.cancel}
          </ButtonLink>
        ) : (
          <Button variant="ghost" data-leaves="" disabled={pending} onClick={cancel}>
            {getMessages().ui.cancel}
          </Button>
        )}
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
      <Sheet open={telling} wide title={getMessages().consults.form.title} icon="stethoscope" onClose={() => setTelling(false)}>
        {direct ? (
          <ConsultForm
            target={direct.source}
            values={{ vet: direct.vet, questions: [] }}
            vets={vets}
            cancel={() => setTelling(false)}
            onSaved={(consultId) => {
              setTelling(false);
              go(`${consultHref({ animalId: props.animalId, id: consultId })}?aviso=guardada`);
            }}
          />
        ) : null}
      </Sheet>
    </>
  );
}
