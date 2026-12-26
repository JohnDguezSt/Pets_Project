"use client";

import { type ReactNode, type SubmitEvent, useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block, FormField, ToastArea, useToast } from "@/design-system/patterns";
import { Button, Combobox, Input, RadioGroup, Select } from "@/design-system/primitives";
import {
  type AlertAnswer,
  CONDITION_KINDS,
  CONDITION_NAME_MAX,
  CONDITION_NOTE_MAX,
  type ConditionKind,
  draftFromAlert,
  suggestedNames,
} from "@/domain/conditions/conditions";
import { OptionalLabel } from "@/features/animals/KindFields";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Sheet, sheetFace, SheetFoot } from "@/features/documents/Sheet";
import type { Them } from "@/features/farewell/them";
import { Points } from "@/features/farewell/Points";
import { FormMessage } from "@/features/forms/FormMessage";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { VetField } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import type { Condition } from "@/server/conditions";
import { type ConditionResult, dropAlert, saveCondition, voidCondition } from "./actions";
import { conditionIcons } from "./format";
import styles from "./Conditions.module.css";

export type ConditionPet = {
  id: string;
  name: string;
  photoUrl: string | null;
  speciesSlug: string;
  them: Them;
  /** Su veterinario habitual, para no escribirlo. */
  vet: string | null;
};

type Values = {
  kind: ConditionKind;
  name: string;
  suspected: boolean;
  resolved: boolean;
  medication: boolean;
  month: string;
  year: string;
  vet: string;
  note: string;
};
type Problem = Exclude<ConditionResult, { ok: true }>;
/** `id` nulo = nuevo; `alert`: lo que se está pasando del texto de antes. */
type Target = { id: string | null; alert: string | null; values: Values };

const EMPTY: Values = { kind: "condition", name: "", suspected: false, resolved: false, medication: false, month: "", year: "", vet: "", note: "" };

const valuesOf = (item: Condition): Values => ({
  kind: item.kind,
  name: item.name,
  suspected: item.suspected,
  resolved: item.resolved,
  medication: item.onMedication,
  month: item.sinceOn && item.sincePrecision !== "year" ? String(Number(item.sinceOn.slice(5, 7))) : "",
  year: item.sinceOn?.slice(0, 4) ?? "",
  vet: item.veterinarian ?? "",
  note: item.note ?? "",
});

/** Las ventanas para agregar, corregir y anular un antecedente, y cómo abrirlas. */
export function useConditionWindow(pet: ConditionPet): {
  add: (kind: ConditionKind) => void;
  edit: (item: Condition) => void;
  classify: (alert: string, answer: AlertAnswer) => void;
  drop: (alert: string) => void;
  /** Hace un cambio sin ventana y avisa cómo salió. */
  run: (action: () => Promise<ConditionResult>, done: string) => void;
  pending: boolean;
  element: ReactNode;
} {
  const t = getMessages().conditions;
  /** Al cerrar se conserva: la ventana se va con lo último que mostró. */
  const [target, setTarget] = useState<Target>({ id: null, alert: null, values: EMPTY });
  const [open, setOpen] = useState<"form" | "voiding" | "dropping" | null>(null);
  /** Cambia en cada apertura: el formulario empieza con lo guardado. */
  const [session, setSession] = useState(0);
  const [pending, startSending] = useTransition();
  const [problem, setProblem] = useState<Problem | null>(null);
  const { toast, notify } = useToast();

  const show = (next: Target, window: "form" | "dropping" = "form") => {
    setTarget(next);
    setProblem(null);
    setSession((value) => value + 1);
    setOpen(window);
  };
  const send = (action: () => Promise<ConditionResult>, done: string, onFail: (problem: Problem) => void = setProblem) =>
    startSending(async () => {
      const result = await action().catch((): ConditionResult => ({ ok: false, message: t.errors.unexpected }));
      if (!result.ok) return onFail(result);
      setOpen(null);
      notify(done);
    });
  const close = (window: typeof open) => () => setOpen((now) => (now === window ? null : now));
  const { values } = target;

  const confirmation = (
    window: "voiding" | "dropping",
    texts: { title: string; points: readonly string[]; cancel: string; confirm: string; pending: string; done: string },
    action: () => Promise<ConditionResult>,
  ) => (
    <Sheet open={open === window} title={texts.title} icon="ban" locked={pending} onClose={close(window)}>
      <Block tone="tint">
        <Points items={texts.points} icons={["eyeOff", "pencil"]} />
        {open === window && problem ? <Alert tone="danger" title={problem.message} announce="polite" /> : null}
      </Block>
      <SheetFoot>
        <Button variant="ghost" disabled={pending} onClick={() => setOpen(null)}>
          {texts.cancel}
        </Button>
        <Button variant="danger" loading={pending} loadingLabel={texts.pending} onClick={() => send(action, texts.done)}>
          {texts.confirm}
        </Button>
      </SheetFoot>
    </Sheet>
  );

  const element = (
    <>
      <Sheet
        open={open === "form"}
        wide
        kicker={pet.name}
        title={target.id ? t.form.editTitle : t.form.addTitle}
        lead={<PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} className={sheetFace} />}
        locked={pending}
        onClose={close("form")}
      >
        <ConditionForm
          key={session}
          pet={pet}
          values={values}
          editing={target.id !== null}
          pending={pending}
          problem={open === "form" ? problem : null}
          onCancel={() => setOpen(null)}
          onVoid={() => {
            setProblem(null);
            setOpen("voiding");
          }}
          onSave={(data) => send(() => saveCondition(pet.id, target.id, target.alert, data), t.form.saved)}
        />
      </Sheet>
      {confirmation("voiding", { ...t.voiding, title: t.voiding.title(values.name) }, () => voidCondition(target.id ?? ""))}
      {confirmation("dropping", { ...t.dropping, points: t.dropping.points(target.alert ?? "") }, () => dropAlert(pet.id, target.alert ?? ""))}
      <ToastArea toast={toast} />
    </>
  );

  const blank: Values = { ...EMPTY, vet: pet.vet ?? "" };
  return {
    add: (kind) => show({ id: null, alert: null, values: { ...blank, kind } }),
    edit: (item) => show({ id: item.id, alert: null, values: valuesOf(item) }),
    // Nadie ha dicho quién se lo dijo: el veterinario no se supone.
    classify: (alert, answer) => show({ id: null, alert, values: { ...EMPTY, ...draftFromAlert(alert, answer) } }),
    drop: (alert) => show({ id: null, alert, values: EMPTY }, "dropping"),
    run: (action, done) => send(action, done, (result) => notify(result.message)),
    pending,
    element,
  };
}

function ConditionForm({
  pet,
  values,
  editing,
  pending,
  problem,
  onCancel,
  onVoid,
  onSave,
}: {
  pet: ConditionPet;
  values: Values;
  editing: boolean;
  pending: boolean;
  problem: Problem | null;
  onCancel: () => void;
  onVoid: () => void;
  onSave: (data: FormData) => void;
}) {
  const { form: t, kinds } = getMessages().conditions;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState(values.kind);
  const [name, setName] = useState(values.name);
  const [suspected, setSuspected] = useState(values.suspected);
  const [resolved, setResolved] = useState(values.resolved);
  const [state, setState] = useState<{ status: "idle" | "error"; message?: string }>({ status: "idle" });
  const [known, setKnown] = useState(problem);
  if (known !== problem) {
    setKnown(problem);
    setState(problem ? { status: "error", message: problem.message } : { status: "idle" });
  }
  useFocusResult(formRef, state);

  const condition = kind === "condition";
  const errors = problem?.fieldErrors ?? {};
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(new FormData(event.currentTarget));
  };

  return (
    <form ref={formRef} id={id} noValidate className={styles.form} onSubmit={submit}>
      <FormMessage state={state} />
      <Block tone="tint">
        <div className={styles.fields}>
          <div className={styles.full}>
            <RadioGroup
              id={`${id}kind`}
              name="kind"
              legend={t.kind}
              appearance="chips"
              defaultValue={kind}
              onValueChange={(value) => setKind(CONDITION_KINDS.find((item) => item === value) ?? "condition")}
              options={CONDITION_KINDS.map((value) => ({ value, label: kinds[value], icon: conditionIcons[value] }))}
            />
          </div>
          <div className={styles.full}>
            <FormField id={`${id}name`} label={t.names[kind](pet.them)} error={errors.name} required>
              {(control) => (
                <Combobox
                  key={kind}
                  {...control}
                  name="name"
                  maxLength={CONDITION_NAME_MAX}
                  placeholder={t.examples[kind]}
                  suggestions={suggestedNames(kind, pet.speciesSlug)}
                  defaultValue={name}
                  onValueChange={setName}
                />
              )}
            </FormField>
          </div>
          {condition ? (
            <>
              <RadioGroup
                id={`${id}source`}
                name="source"
                legend={t.source}
                appearance="chips"
                defaultValue={suspected ? "me" : "vet"}
                onValueChange={(value) => setSuspected(value === "me")}
                options={(["vet", "me"] as const).map((value) => ({ value, label: t.sources[value] }))}
              />
              <RadioGroup
                id={`${id}state`}
                name="state"
                legend={t.state}
                appearance="chips"
                defaultValue={resolved ? "past" : "now"}
                onValueChange={(value) => setResolved(value === "past")}
                options={(["now", "past"] as const).map((value) => ({ value, label: t.states[value] }))}
              />
              {suspected || resolved ? null : (
                <div className={`${styles.full} enter`}>
                  <RadioGroup
                    id={`${id}medication`}
                    name="medication"
                    legend={t.medication}
                    appearance="chips"
                    defaultValue={values.medication ? "yes" : "no"}
                    options={(["yes", "no"] as const).map((value) => ({ value, label: t[value] }))}
                  />
                </div>
              )}
            </>
          ) : null}
          <SinceField id={`${id}since`} label={condition && !resolved ? t.since : t.when} values={values} error={errors.year} />
          {condition && !suspected ? (
            <div className="enter">
              <FormField id={`${id}vet`} label={<OptionalLabel>{t.vet}</OptionalLabel>} error={errors.vet}>
                {(control) => <VetField {...control} name="vet" defaultValue={values.vet} />}
              </FormField>
            </div>
          ) : null}
          <div className={styles.full}>
            <FormField id={`${id}note`} label={<OptionalLabel>{t.note}</OptionalLabel>} error={errors.note}>
              {(control) => (
                <Input
                  {...control}
                  name="note"
                  autoComplete="off"
                  maxLength={CONDITION_NOTE_MAX}
                  placeholder={kind === "allergy" ? t.allergyNoteExample : t.noteExample}
                  defaultValue={values.note}
                />
              )}
            </FormField>
          </div>
        </div>
      </Block>
      <SheetFoot apart={editing}>
        {editing ? (
          <Button variant="ghost" className={styles.danger} disabled={pending} onClick={onVoid}>
            <Icon name="ban" />
            {t.void}
          </Button>
        ) : (
          <Button variant="ghost" disabled={pending} onClick={onCancel}>
            {getMessages().ui.cancel}
          </Button>
        )}
        <Button type="submit" form={id} loading={pending} loadingLabel={t.saving}>
          {t.save}
        </Button>
      </SheetFoot>
    </form>
  );
}

/** El mes, si se sabe, y el año. */
function SinceField({ id, label, values, error }: { id: string; label: string; values: Values; error?: string }) {
  const t = getMessages().conditions.form;
  return (
    <fieldset className={styles.since} aria-describedby={`${id}hint`}>
      <legend>
        <OptionalLabel>{label}</OptionalLabel>
      </legend>
      <p id={`${id}hint`} className={styles.hint}>
        {t.sinceHint}
      </p>
      <div className={styles.parts}>
        <FormField id={`${id}month`} label={t.month}>
          {(control) => (
            <Select
              {...control}
              name="month"
              defaultValue={values.month}
              options={[
                { value: "", label: t.noMonth },
                ...getMessages().animalForm.months.map((month, index) => ({
                  value: String(index + 1),
                  label: month.charAt(0).toUpperCase() + month.slice(1),
                })),
              ]}
            />
          )}
        </FormField>
        <FormField id={`${id}year`} label={t.year} error={error}>
          {(control) => <Input {...control} name="year" inputMode="numeric" autoComplete="off" maxLength={4} defaultValue={values.year} />}
        </FormField>
      </div>
    </fieldset>
  );
}
