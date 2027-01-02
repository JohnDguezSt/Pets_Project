"use client";

import { type ReactNode, type SubmitEvent, useId, useRef, useState, useTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, FormField, ToastArea, useToast } from "@/design-system/patterns";
import { Button, Combobox, Input, RadioGroup, Select } from "@/design-system/primitives";
import { commonConditions, conditionCare } from "@/domain/care/conditions";
import {
  type AlertAnswer,
  COMMON_NAMES,
  CONDITION_KINDS,
  CONDITION_NAME_MAX,
  CONDITION_NOTE_MAX,
  type ConditionKind,
  draftFromAlert,
} from "@/domain/conditions/conditions";
import { OptionalLabel } from "@/features/animals/KindFields";
import { SheetFoot } from "@/features/documents/Sheet";
import type { Them } from "@/features/farewell/them";
import { Points } from "@/features/farewell/Points";
import { FormMessage } from "@/features/forms/FormMessage";
import { Boxes, Picks } from "@/features/forms/Boxes";
import { Extras } from "@/features/forms/Extras";
import phrase from "@/features/forms/Phrase.module.css";
import { VetPanel } from "@/features/forms/BoxPanels";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { PetSheet } from "@/features/windows/PetSheet";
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
  /** La consulta desde la que se anota: queda unida a ella. */
  visitId?: string;
  /** Falleció: ya no hay revisiones que ajustar. */
  gone?: boolean;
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
    <PetSheet open={open === window} petId={pet.id} title={texts.title} locked={pending} onClose={close(window)}>
      <Points items={texts.points} icons={["eyeOff", "pencil"]} />
      {open === window && problem ? <Alert tone="danger" title={problem.message} announce="polite" /> : null}
      <SheetFoot>
        <Button variant="ghost" disabled={pending} onClick={() => setOpen(null)}>
          {texts.cancel}
        </Button>
        <Button variant="danger" loading={pending} loadingLabel={texts.pending} onClick={() => send(action, texts.done)}>
          {texts.confirm}
        </Button>
      </SheetFoot>
    </PetSheet>
  );

  const element = (
    <>
      <PetSheet
        open={open === "form"}
        wide
        petId={pet.id}
        art="report"
        title={target.id ? t.form.editTitle(pet.name) : t.form.addTitle(pet.name)}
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
          onVoid={() => {
            setProblem(null);
            setOpen("voiding");
          }}
          onSave={(data, changesChecks) =>
            send(() => saveCondition(pet.id, target.id, target.alert, pet.visitId ?? null, data), changesChecks ? t.form.savedChecks : t.form.saved)
          }
        />
      </PetSheet>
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
  onVoid,
  onSave,
}: {
  pet: ConditionPet;
  values: Values;
  editing: boolean;
  pending: boolean;
  problem: Problem | null;
  onVoid: () => void;
  /** `changesChecks`: suma algo a sus revisiones. */
  onSave: (data: FormData, changesChecks: boolean) => void;
}) {
  const { form: t, kinds } = getMessages().conditions;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState(values.kind);
  const [name, setName] = useState(values.name);
  const [suspected, setSuspected] = useState(values.suspected);
  const [resolved, setResolved] = useState(values.resolved);
  const [medication, setMedication] = useState(values.medication);
  const [vet, setVet] = useState(values.vet);
  /** El campo guarda su propio texto: cambia al elegir con un toque. */
  const [field, setField] = useState(0);
  const [state, setState] = useState<{ status: "idle" | "error"; message?: string }>({ status: "idle" });
  const [known, setKnown] = useState(problem);
  if (known !== problem) {
    setKnown(problem);
    setState(problem ? { status: "error", message: problem.message } : { status: "idle" });
  }
  useFocusResult(formRef, state);

  const condition = kind === "condition";
  const errors = problem?.fieldErrors ?? {};
  const written = name.trim();
  const care =
    written.length < 3
      ? null
      : conditionCare(pet.speciesSlug, {
          id: "",
          kind,
          name: written,
          suspected: condition && suspected,
          resolved: condition && resolved,
          onMedication: condition && medication,
          note: null,
        });
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(new FormData(event.currentTarget), !pet.gone && care !== null && !care.toConfirm);
  };

  const suggestions = kind === "condition" ? commonConditions(pet.speciesSlug) : COMMON_NAMES[kind];
  const usual = suggestions.slice(0, 4).map((item) => (typeof item === "string" ? item : item.value));
  /** Ya traía algo que no está entre lo de un toque. */
  const [other] = useState(values.name !== "" && !usual.includes(values.name));
  const pick = (next: string) => {
    setName(next);
    setField((count) => count + 1);
  };
  const nameLabel = t.names[kind](pet.them);

  return (
    <form ref={formRef} id={id} noValidate className={phrase.form} onSubmit={submit}>
      <FormMessage state={state} />
      <Boxes
        problem={problem ?? undefined}
        boxes={[
          {
            key: "kind",
            icon: conditionIcons[kind],
            label: t.kind,
            text: kind,
            open: true,
            panel: (
              <RadioGroup
                id={`${id}kind`}
                name="kind"
                legend={<span className="visuallyHidden">{t.kind}</span>}
                appearance="boxes"
                defaultValue={kind}
                onValueChange={(value) => {
                  setKind(CONDITION_KINDS.find((item) => item === value) ?? "condition");
                  // Lo que eligió con un toque era de la otra lista; lo que escribió se queda.
                  if (usual.includes(name)) pick("");
                }}
                options={CONDITION_KINDS.map((value) => ({ value, label: kinds[value], icon: conditionIcons[value] }))}
              />
            ),
          },
          {
            key: "name",
            icon: "pencil",
            label: nameLabel,
            text: written,
            open: true,
            invalid: errors.name !== undefined,
            panel: (
              <>
                <Picks label={t.boxes.common} value={name} options={usual.map((one) => ({ value: one, label: one }))} onPick={pick} />
                <Extras
                  wide
                  items={[
                    {
                      key: "write",
                      label: t.boxes.write,
                      shown: other || errors.name !== undefined,
                      content: (
                        <FormField id={`${id}name`} label={<span className="visuallyHidden">{nameLabel}</span>} error={errors.name} required>
                          {(control) => (
                            <Combobox
                              key={`${kind}${field}`}
                              {...control}
                              name="name"
                              maxLength={CONDITION_NAME_MAX}
                              placeholder={t.examples[kind]}
                              suggestions={suggestions}
                              defaultValue={name}
                              onValueChange={setName}
                            />
                          )}
                        </FormField>
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          condition
            ? {
                key: "state",
                icon: "clock",
                label: t.state,
                short: t.boxes.state,
                text: t.states[resolved ? "past" : "now"],
                quick: true,
                panel: (
                  <RadioGroup
                    id={`${id}state`}
                    name="state"
                    legend={<span className="visuallyHidden">{t.state}</span>}
                    appearance="boxes"
                    defaultValue={resolved ? "past" : "now"}
                    onValueChange={(value) => setResolved(value === "past")}
                    options={(["now", "past"] as const).map((value) => ({ value, label: t.states[value], icon: value === "now" ? "clock" : "history" }))}
                  />
                ),
              }
            : null,
          condition
            ? {
                key: "source",
                icon: "stethoscope",
                label: t.source,
                short: t.boxes.source,
                text: suspected ? t.boxes.suspected : t.boxes.confirmed(vet.trim()),
                invalid: errors.vet !== undefined,
                panel: (finish) => (
                  <>
                    <RadioGroup
                      id={`${id}source`}
                      name="source"
                      legend={<span className="visuallyHidden">{t.source}</span>}
                      appearance="boxes"
                      defaultValue={suspected ? "me" : "vet"}
                      onValueChange={(value) => setSuspected(value === "me")}
                      options={(["vet", "me"] as const).map((value) => ({ value, label: t.sources[value], icon: value === "vet" ? "stethoscope" : "eye" }))}
                    />
                    {suspected ? null : (
                      <div className={`${phrase.stack} enter`}>
                        <p className={phrase.note} aria-hidden="true">
                          {t.vet}
                        </p>
                        <VetPanel id={`${id}vet`} name="vet" label={t.vet} value={vet} error={errors.vet} onChange={setVet} finish={finish} />
                      </div>
                    )}
                  </>
                ),
              }
            : null,
          condition && !suspected && !resolved
            ? {
                key: "medication",
                icon: "pill",
                label: t.medication,
                short: t.boxes.medication,
                text: medication ? t.yes : t.no,
                quick: true,
                panel: (
                  <RadioGroup
                    id={`${id}medication`}
                    name="medication"
                    legend={<span className="visuallyHidden">{t.medication}</span>}
                    appearance="boxes"
                    defaultValue={medication ? "yes" : "no"}
                    onValueChange={(value) => setMedication(value === "yes")}
                    options={(["yes", "no"] as const).map((value) => ({ value, label: t[value], icon: value === "yes" ? "pill" : "ban" }))}
                  />
                ),
              }
            : null,
        ]}
      />
      {pet.gone ? null : (
        <div aria-live="polite">
          <Preview kind={kind} started={written.length >= 3} care={care} />
        </div>
      )}
      <Extras
        items={[
          {
            key: "since",
            label: condition && !resolved ? t.boxes.addSince : t.boxes.addWhen,
            shown: values.year !== "" || errors.year !== undefined,
            content: <SinceField id={`${id}since`} label={condition && !resolved ? t.since : t.when} values={values} error={errors.year} />,
          },
          {
            key: "note",
            label: t.boxes.addNote,
            shown: values.note !== "" || errors.note !== undefined,
            content: (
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
            ),
          },
        ]}
      />
      <SheetFoot>
        {editing ? (
          <Button variant="dangerOutline" disabled={pending} onClick={onVoid}>
            <Icon name="ban" />
            {t.void}
          </Button>
        ) : null}
        <Button type="submit" form={id} loading={pending} loadingLabel={t.saving}>
          {t.save}
        </Button>
      </SheetFoot>
    </form>
  );
}

/** Qué cambia en sus revisiones con lo que va escrito, antes de guardarlo. */
function Preview({ kind, started, care }: { kind: ConditionKind; started: boolean; care: ReturnType<typeof conditionCare> }) {
  const { preview: t } = getMessages().conditions;
  const card = (key: string, icon: IconName, body: ReactNode) => (
    <div key={key} className={`${styles.preview} enter`}>
      <Icon name={icon} />
      <div>{body}</div>
    </div>
  );
  const text = (item: { title: string; text: string }) => (
    <>
      <b>{item.title}</b>
      {item.text}
    </>
  );
  if (!started) return card("start", "lightbulb", text(t.start));
  if (!care) {
    const plain = kind === "allergy" || kind === "reaction" ? t.nothing.allergy : t.nothing.other;
    return card(plain, "filePdf", text({ title: t.nothing.title, text: plain }));
  }
  if (care.toConfirm) return card("confirm", "circleHelp", text(t.toConfirm));
  return card(
    care.key,
    care.icon,
    <>
      <small>{t.adds}</small>
      <b>{care.name}</b>
      {care.why()}{" "}
      {care.source ? (
        <a href={care.source.url} target="_blank" rel="noreferrer" aria-label={getMessages().care.source(care.source.name)}>
          {care.source.name}
        </a>
      ) : null}
    </>,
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
