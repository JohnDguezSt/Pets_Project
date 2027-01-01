"use client";

import { Fragment, type ReactNode, useActionState, useId, useRef, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { CheckGroup, Combobox, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { vaccineParts } from "@/domain/vaccines/schedule";
import { findVaccineRule } from "@/domain/vaccines/suggest";
import { OptionalLabel } from "@/features/animals/KindFields";
import { SheetFoot } from "@/features/documents/Sheet";
import { FormMessage } from "@/features/forms/FormMessage";
import { type Box, Boxes, Picks } from "@/features/forms/Boxes";
import { type Extra, Extras } from "@/features/forms/Extras";
import phrase from "@/features/forms/Phrase.module.css";
import { DayPanel, dayWords, VetPanel } from "@/features/forms/BoxPanels";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { HealthField, HealthFormState, HealthFormValues, HealthKind } from "./form-state";
import { formatRecordDate } from "./format";
import styles from "./HealthForm.module.css";
import { NextDue } from "./NextDue";
import { ParasiteFields } from "./ParasiteFields";
import type { VaccineAid } from "./vaccine-aid";
import { type PastWeight, WeightDial, type WeightUnit } from "./WeightDial";

type HealthFormProps = {
  kind: HealthKind;
  /** Server Action ligada al animal y al tipo. */
  action: (state: HealthFormState, formData: FormData) => Promise<HealthFormState>;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  /** Nombres de vacuna y próxima fecha según la especie. */
  aid?: VaccineAid;
  /** El registro que se corrige. */
  recordId?: string;
  initialValues?: HealthFormValues;
  /** Sus pesos anteriores, del más reciente al más antiguo. */
  pastWeights?: readonly PastWeight[];
  /** Texto del botón; por defecto «Guardar vacuna/peso/nota». */
  submitLabel?: string;
  /** `inline`: dentro de una pantalla, con su botón al final y sin nota (Peso). */
  look?: "window" | "inline";
  /** Está en una ventana que muestra otra cosa: tampoco se ve su botón. */
  hidden?: boolean;
  /** Al final de los campos. */
  children?: ReactNode;
};

/** Registrar o corregir una vacuna, un peso o una nota, con cada dato en su cuadro. */
export function HealthForm({
  kind,
  action: submit,
  today,
  aid,
  recordId,
  initialValues,
  pastWeights = [],
  submitLabel,
  look = "window",
  hidden = false,
  children,
}: HealthFormProps) {
  const t = getMessages().health;
  const id = useId();
  const [state, action] = useActionState(submit, { status: "idle", attempt: 0, values: initialValues });
  const formRef = useRef<HTMLFormElement>(null);
  useFocusResult(formRef, state);
  const save = (
    <SubmitButton form={id} block={look === "inline"} pendingLabel={t.saving}>
      {submitLabel ?? t.save[kind]}
    </SubmitButton>
  );
  const props: FieldsProps = { today, values: state.values ?? {}, errors: state.fieldErrors ?? {}, withNote: look !== "inline" };
  return (
    <form ref={formRef} id={id} action={action} noValidate className={phrase.form}>
      <FormMessage state={state} />
      <Fragment key={state.attempt}>
        {kind === "vaccine" ? <VaccineFields {...props} aid={aid} recordId={recordId} /> : kind === "parasite" ? <ParasiteFields {...props} aid={aid} recordId={recordId} /> : kind === "weight" ? <WeightFields {...props} past={pastWeights} /> : <NoteFields {...props} />}
      </Fragment>
      {children}
      {look === "inline" ? save : <SheetFoot hidden={hidden}>{save}</SheetFoot>}
    </form>
  );
}

export type FieldsProps = {
  today: string;
  values: HealthFormValues;
  errors: Partial<Record<HealthField, string>>;
  withNote: boolean;
};

/** Con cuántas empieza la lista de vacunas para elegir con un toque. */
const FIRST_VACCINES = 4;

function VaccineFields({ today, aid, recordId, values, errors }: FieldsProps & { aid?: VaccineAid; recordId?: string }) {
  const t = getMessages().health;
  const uid = useId();
  const [vaccine, setVaccine] = useState(values.vaccineName ?? "");
  /** El campo guarda su propio texto: cambia al elegir una con un toque. */
  const [field, setField] = useState(0);
  const [applied, setApplied] = useState(() => appliedDate(values));
  const [parts, setParts] = useState(values.parts ?? []);
  const [by, setBy] = useState(values.administeredBy ?? "");
  /** Lo que puede traer, si es una combinada. */
  const combined = (name: string) => (aid ? findVaccineRule(aid.pet.species, name)?.parts : undefined);
  const choices = combined(vaccine);
  const usual = (aid?.names ?? []).map((item) => (typeof item === "string" ? item : item.value)).slice(0, FIRST_VACCINES);
  /** Ya traía una que no está entre las de un toque. */
  const [other] = useState(vaccine !== "" && !usual.includes(vaccine));
  const nameField = (
    <FormField id={`${uid}vaccine_name`} label={usual.length > 0 ? <span className="visuallyHidden">{t.vaccineName}</span> : t.vaccineName} error={errors.vaccineName} required>
      {(control) => (
        <Combobox
          key={field}
          {...control}
          name="vaccine_name"
          maxLength={80}
          placeholder={t.vaccineNameHint}
          suggestions={aid?.names ?? []}
          defaultValue={vaccine}
          onValueChange={setVaccine}
        />
      )}
    </FormField>
  );

  return (
    <>
      <Boxes
        boxes={[
          {
            key: "name",
            icon: "syringe",
            label: t.boxes.whichVaccine,
            text: vaccine.trim(),
            open: true,
            invalid: errors.vaccineName !== undefined,
            panel:
              usual.length === 0 ? (
                nameField
              ) : (
                <>
                  <Picks
                    label={t.boxes.usual}
                    value={vaccine}
                    options={usual.map((name) => ({ value: name, label: name, icon: combined(name) ? "listChecks" : "shieldCheck" }))}
                    onPick={(name) => {
                      setVaccine(name);
                      setField((count) => count + 1);
                    }}
                  />
                  <Extras wide items={[{ key: "other", label: t.boxes.otherVaccine, shown: other || errors.vaccineName !== undefined, content: nameField }]} />
                </>
              ),
          },
          choices
            ? {
                key: "parts",
                icon: "listChecks",
                label: t.parts.legend,
                text: parts.join(),
                open: true,
                optional: true,
                help: t.parts.help,
                panel: (
                  <CheckGroup
                    id={`${uid}components`}
                    name="components"
                    appearance="boxes"
                    legend={<span className="visuallyHidden">{t.parts.legend}</span>}
                    none={t.parts.unknown}
                    options={choices.map((value) => ({ value, label: vaccineParts[value].label }))}
                    value={parts}
                    onValueChange={setParts}
                  />
                ),
              }
            : null,
          // Se copia de la cartilla: la fecha no empieza en hoy.
          whenBox({ uid, label: t.appliedWhen, today, values, error: errors.date, applied, onChange: setApplied }),
          {
            key: "by",
            icon: "stethoscope",
            label: t.administeredBy,
            short: t.boxes.who,
            text: by.trim(),
            optional: true,
            invalid: errors.administeredBy !== undefined,
            panel: (finish) => (
              <VetPanel
                id={`${uid}administered_by`}
                name="administered_by"
                label={t.administeredBy}
                placeholder={t.administeredByExample}
                value={by}
                error={errors.administeredBy}
                onChange={setBy}
                finish={finish}
              />
            ),
          },
        ]}
      />
      <NextDue
        id={`${uid}next_due`}
        today={today}
        values={values}
        error={errors.nextDue}
        pet={aid?.pet}
        vaccine={vaccine}
        applied={applied}
        parts={choices ? parts : undefined}
        recordId={recordId}
      />
      <Note kind="vaccine" id={`${uid}note`} value={values.note} error={errors.note} />
    </>
  );
}

const units = ["kg", "g", "lb"] as const;
const methods = ["scale", "vet", "estimate"] as const;
const methodIcons = { scale: "weight", vet: "stethoscope", estimate: "eye" } as const;

function WeightFields({ today, values, errors, withNote, past }: FieldsProps & { past: readonly PastWeight[] }) {
  const t = getMessages().health;
  const uid = useId();
  const [unit, setUnit] = useState<WeightUnit>(units.find((item) => item === values.unit) ?? "kg");
  const [filled, setFilled] = useState(Boolean(values.value));
  const [day, setDay] = useState(values.dateDay ?? today);
  const [method, setMethod] = useState<(typeof methods)[number]>(methods.find((item) => item === values.method) ?? "scale");
  return (
    <>
      <input type="hidden" name="date_precision" value="day" />
      <Boxes
        boxes={[
          {
            key: "value",
            icon: "weight",
            label: t.boxes.weight,
            text: filled ? t.boxes.weight : "",
            open: true,
            invalid: errors.value !== undefined,
            panel: (
              <>
                <WeightDial id={`${uid}value`} unit={unit} defaultValue={values.value} past={past} today={today} error={errors.value} onFilled={setFilled} />
                <RadioGroup
                  id={`${uid}unit`}
                  name="unit"
                  legend={<span className="visuallyHidden">{t.weightUnit}</span>}
                  appearance="segments"
                  defaultValue={unit}
                  onValueChange={(value) => setUnit(units.find((item) => item === value) ?? "kg")}
                  options={units.map((value) => ({ value, label: t.units[value] }))}
                />
              </>
            ),
          },
          {
            key: "day",
            icon: "calendar",
            label: t.measuredOn,
            text: dayWords(day, today),
            invalid: errors.date !== undefined,
            panel: (finish) => <DayPanel id={`${uid}date_day`} name="date_day" label={t.measuredOn} today={today} value={day} error={errors.date} onChange={setDay} finish={finish} />,
          },
          {
            key: "method",
            icon: "hospital",
            label: t.method,
            short: t.boxes.how,
            text: t.methods[method],
            quick: true,
            panel: (
              <RadioGroup
                id={`${uid}method`}
                name="method"
                legend={<span className="visuallyHidden">{t.method}</span>}
                appearance="boxes"
                defaultValue={method}
                onValueChange={(value) => setMethod(methods.find((item) => item === value) ?? "scale")}
                options={methods.map((value) => ({ value, label: t.methods[value], icon: methodIcons[value] }))}
              />
            ),
          },
        ]}
      />
      {withNote ? <Note kind="weight" id={`${uid}note`} value={values.note} error={errors.note} /> : null}
    </>
  );
}

function NoteFields({ today, values, errors }: FieldsProps) {
  const t = getMessages().health;
  const uid = useId();
  const [applied, setApplied] = useState(() => appliedDate({ ...values, dateDay: values.dateDay ?? today }));
  return (
    <>
      <FormField id={`${uid}note`} label={t.noteBody} error={errors.note} required>
        {(control) => <Textarea {...control} name="note" maxLength={2000} rows={5} placeholder={t.notePlaceholders.note} defaultValue={values.note} />}
      </FormField>
      <Boxes boxes={[whenBox({ uid, label: t.noteOn, today, fallback: today, values, error: errors.date, applied, onChange: setApplied })]} />
    </>
  );
}

type NoteProps = { kind: HealthKind; id: string; value?: string; error?: string };

const Note = (props: NoteProps) => <Extras items={[noteExtra(props)]} />;

/** La nota opcional, para ponerla junto a otras cosas que se agregan con «+». */
export function noteExtra({ kind, id, value, error }: NoteProps): Extra {
  const t = getMessages().health;
  return {
    key: "note",
    label: t.boxes.addNote,
    shown: Boolean(value) || error !== undefined,
    content: (
      <FormField id={id} label={<OptionalLabel>{t.note}</OptionalLabel>} error={error}>
        {(control) => <Textarea {...control} name="note" maxLength={2000} rows={2} placeholder={t.notePlaceholders[kind]} defaultValue={value} />}
      </FormField>
    ),
  };
}

/** Cuánto pesó, con la unidad al lado. */
export function WeightField({
  id,
  label,
  previous,
  values,
  error,
}: {
  id: string;
  /** Con otra etiqueta, el peso es opcional. */
  label?: ReactNode;
  previous?: string;
  values: HealthFormValues;
  error?: string;
}) {
  const t = getMessages().health;
  return (
    <FormField id={id} label={label ?? t.weightValue} hint={previous} error={error} required={!label}>
      {(control) => (
        <div className={styles.weight}>
          <Input
            {...control}
            name="value"
            inputMode="decimal"
            autoComplete="off"
            maxLength={11}
            placeholder="0.0"
            className={styles.bigNumber}
            defaultValue={values.value}
          />
          <RadioGroup
            id={`${id}unit`}
            name="unit"
            legend={<span className="visuallyHidden">{t.weightUnit}</span>}
            appearance="chips"
            defaultValue={values.unit ?? "kg"}
            options={(["kg", "g", "lb"] as const).map((value) => ({ value, label: t.units[value] }))}
          />
        </div>
      )}
    </FormField>
  );
}

/** Lo que se sabe de la fecha: AAAA-MM-DD, AAAA-MM, AAAA o nada todavía. */
function appliedDate({ datePrecision = "day", dateDay = "", dateMonth = "", dateYear = "" }: HealthFormValues): string {
  if (datePrecision === "day") return dateDay;
  const year = dateYear.trim();
  if (!/^\d{4}$/.test(year)) return "";
  return dateMonth ? `${year}-${dateMonth.padStart(2, "0")}` : year;
}

/** «Cuándo»: el día o, si no se sabe, el mes y el año, o solo el año. */
function whenBox({ applied, today, ...props }: Omit<Parameters<typeof WhenPanel>[0], "finish" | "onChange"> & { applied: string; onChange: (date: string) => void }): Box {
  const t = getMessages().health;
  return {
    key: "when",
    icon: "calendar",
    label: props.label,
    short: t.boxes.when,
    text: applied.length === 10 ? dayWords(applied, today) : applied.length === 7 ? formatRecordDate(`${applied}-01`, "month") : applied ? t.boxes.inYear(applied) : "",
    invalid: props.error !== undefined,
    panel: (finish) => <WhenPanel today={today} {...props} finish={finish} />,
  };
}

function WhenPanel({
  uid,
  label,
  today,
  fallback,
  values,
  error,
  onChange,
  finish,
}: {
  uid: string;
  label: string;
  today: string;
  /** Día que ya viene puesto. */
  fallback?: string;
  values: HealthFormValues;
  error?: string;
  /** La fecha que se va formando, como en `appliedDate`. */
  onChange: (date: string) => void;
  finish: () => void;
}) {
  const t = getMessages().health;
  const [exact, setExact] = useState((values.datePrecision ?? "day") === "day");
  const [day, setDay] = useState(values.dateDay ?? fallback ?? "");
  const [month, setMonth] = useState(values.dateMonth ?? "");
  const [year, setYear] = useState(values.dateYear ?? "");
  const partial = (dateMonth: string, dateYear: string) => onChange(appliedDate({ datePrecision: "month", dateMonth, dateYear }));
  const change = (
    <button
      type="button"
      className={styles.linkButton}
      onClick={() => {
        setExact(!exact);
        if (exact) partial(month, year);
        else onChange(day);
      }}
    >
      {exact ? t.dayUnknown : t.dayKnown}
    </button>
  );
  if (exact)
    return (
      <>
        <input type="hidden" name="date_precision" value="day" />
        <DayPanel
          id={`${uid}date_day`}
          name="date_day"
          label={label}
          today={today}
          value={day}
          error={error}
          onChange={(next) => {
            setDay(next);
            onChange(next);
          }}
          finish={finish}
        />
        {change}
      </>
    );
  return (
    <>
      <input type="hidden" name="date_precision" value={month ? "month" : "year"} />
      <div className={styles.parts}>
        <FormField id={`${uid}date_month`} label={<OptionalLabel>{t.month}</OptionalLabel>}>
          {(control) => (
            <Select
              {...control}
              name="date_month"
              defaultValue={month}
              onValueChange={(value) => {
                setMonth(value);
                partial(value, year);
              }}
              options={[
                { value: "", label: t.noMonth },
                ...getMessages().animalForm.months.map((name, index) => ({
                  value: String(index + 1),
                  label: name.charAt(0).toUpperCase() + name.slice(1),
                })),
              ]}
            />
          )}
        </FormField>
        <FormField id={`${uid}date_year`} label={t.year} error={error} required>
          {(control) => (
            <Input
              {...control}
              name="date_year"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder={today.slice(0, 4)}
              value={year}
              onChange={(event) => {
                setYear(event.target.value);
                partial(month, event.target.value);
              }}
            />
          )}
        </FormField>
      </div>
      {change}
    </>
  );
}
