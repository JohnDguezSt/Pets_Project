"use client";

import { type ReactNode, useActionState, useId, useRef, useState } from "react";
import { Block, FormField } from "@/design-system/patterns";
import { Button, ButtonLink, Combobox, DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { OptionalLabel } from "@/features/animals/KindFields";
import { SheetFoot } from "@/features/documents/Sheet";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { HealthField, HealthFormState, HealthFormValues, HealthKind } from "./form-state";
import styles from "./HealthForm.module.css";

type HealthFormProps = {
  kind: HealthKind;
  /** Server Action ligada al animal y al tipo. */
  action: (state: HealthFormState, formData: FormData) => Promise<HealthFormState>;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  /** Sugerencias de nombres de vacuna según el grupo de cuidado. */
  suggestions?: readonly string[];
  initialValues?: HealthFormValues;
  /** «El anterior fue 12.1 kg, el 10 de diciembre.» */
  previousWeight?: string;
  /** Texto del botón; por defecto «Guardar vacuna/peso/nota». */
  submitLabel?: string;
  /**
   * `block`: los campos en su bloque de color y los botones al pie. `tabs`: el
   * bloque lo pone quien lo usa. `short`: solo los campos y el botón (Peso).
   */
  look?: "block" | "tabs" | "short";
  /** Cancelar: cierra la ventana o vuelve a la página de la mascota. */
  cancel?: string | (() => void);
  /** Está en una pestaña que no se ve: tampoco se ven sus botones. */
  hidden?: boolean;
  /** Al final de los campos. */
  children?: ReactNode;
};

/** Registrar o corregir una vacuna, un peso o una nota. */
export function HealthForm({
  kind,
  action: submit,
  today,
  suggestions = [],
  initialValues,
  previousWeight,
  submitLabel,
  look = "block",
  cancel,
  hidden = false,
  children,
}: HealthFormProps) {
  const t = getMessages().health;
  const id = useId();
  const [state, action] = useActionState(submit, { status: "idle", attempt: 0, values: initialValues });
  const formRef = useRef<HTMLFormElement>(null);
  useFocusResult(formRef, state);
  const fields = (
    <>
      <div className={styles.fields}>
        <Fields
          key={state.attempt}
          kind={kind}
          today={today}
          suggestions={suggestions}
          values={state.values ?? {}}
          errors={state.fieldErrors ?? {}}
          previousWeight={previousWeight}
          withNote={look !== "short"}
        />
      </div>
      {children}
    </>
  );
  const save = (
    <SubmitButton form={id} block={look === "short"} pendingLabel={t.saving}>
      {submitLabel ?? t.save[kind]}
    </SubmitButton>
  );

  return (
    <form ref={formRef} id={id} action={action} noValidate className={styles.form}>
      <FormMessage state={state} />
      {look === "block" ? <Block tone="tint">{fields}</Block> : fields}
      {look === "short" ? (
        save
      ) : (
        <SheetFoot hidden={hidden}>
          {typeof cancel === "string" ? (
            <ButtonLink variant="ghost" href={cancel}>
              {getMessages().ui.cancel}
            </ButtonLink>
          ) : (
            <Button variant="ghost" onClick={cancel}>
              {getMessages().ui.cancel}
            </Button>
          )}
          {save}
        </SheetFoot>
      )}
    </form>
  );
}

type FieldsProps = {
  kind: HealthKind;
  today: string;
  suggestions: readonly string[];
  values: HealthFormValues;
  errors: Partial<Record<HealthField, string>>;
  previousWeight?: string;
  withNote: boolean;
};

function Fields({ kind, today, suggestions, values, errors, previousWeight, withNote }: FieldsProps) {
  const t = getMessages().health;
  const uid = useId();
  const id = (name: string) => `${uid}${name}`;

  const note = (
    <div className={styles.full}>
      <FormField
        id={id("note")}
        label={kind === "note" ? t.noteBody : <OptionalLabel>{t.note}</OptionalLabel>}
        error={errors.note}
        required={kind === "note"}
      >
        {(control) => (
          <Textarea
            {...control}
            name="note"
            maxLength={2000}
            rows={kind === "note" ? 5 : 2}
            placeholder={t.notePlaceholders[kind]}
            defaultValue={values.note}
          />
        )}
      </FormField>
    </div>
  );

  if (kind === "note")
    return (
      <>
        {note}
        <WhenField uid={uid} label={t.noteOn} today={today} fallback={today} values={values} error={errors.date} />
      </>
    );

  if (kind === "weight")
    return (
      <>
        <WeightField id={id("value")} previous={previousWeight} values={values} error={errors.value} />
        {/* El peso solo pide el día; por defecto, hoy. */}
        <FormField id={id("date_day")} label={t.measuredOn} error={errors.date} required>
          {(control) => (
            <>
              <input type="hidden" name="date_precision" value="day" />
              <DatePicker
                {...control}
                name="date_day"
                min="1900-01-01"
                max={today}
                today={today}
                defaultValue={values.dateDay ?? today}
              />
            </>
          )}
        </FormField>
        <div className={styles.full}>
          <RadioGroup
            id={id("method")}
            name="method"
            legend={t.method}
            appearance="chips"
            defaultValue={values.method ?? "scale"}
            options={(["scale", "vet", "estimate"] as const).map((value) => ({ value, label: t.methods[value] }))}
          />
        </div>
        {withNote ? note : null}
      </>
    );

  return (
    <>
      <FormField id={id("vaccine_name")} label={t.vaccineName} error={errors.vaccineName} required>
        {(control) => (
          <Combobox
            {...control}
            name="vaccine_name"
            maxLength={80}
            placeholder={t.vaccineNameHint}
            suggestions={suggestions}
            defaultValue={values.vaccineName}
          />
        )}
      </FormField>
      <FormField id={id("administered_by")} label={<OptionalLabel>{t.administeredBy}</OptionalLabel>} error={errors.administeredBy}>
        {(control) => (
          <Input
            {...control}
            name="administered_by"
            autoComplete="off"
            maxLength={120}
            placeholder={t.administeredByExample}
            defaultValue={values.administeredBy}
          />
        )}
      </FormField>
      {/* Se copia de la cartilla: la fecha no empieza en hoy. */}
      <WhenField uid={uid} label={t.appliedWhen} today={today} values={values} error={errors.date} />
      <NextDue id={id("next_due")} today={today} values={values} error={errors.nextDue} />
      {note}
    </>
  );
}

/** Cuánto pesó, con la unidad al lado. */
function WeightField({
  id,
  previous,
  values,
  error,
}: {
  id: string;
  previous?: string;
  values: HealthFormValues;
  error?: string;
}) {
  const t = getMessages().health;
  return (
    <FormField id={id} label={t.weightValue} hint={previous} error={error} required>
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

/** Basta con poner la fecha: así se sabe que hay una próxima. */
function NextDue({ id, today, values, error }: { id: string; today: string; values: HealthFormValues; error?: string }) {
  const t = getMessages().health;
  const [hasNext, setHasNext] = useState(values.hasNext ?? false);
  return (
    <>
      {hasNext ? <input type="hidden" name="has_next" value="on" /> : null}
      <FormField id={id} label={<OptionalLabel>{t.nextDue}</OptionalLabel>} hint={t.nextDueHint} error={error}>
        {(control) => (
          <DatePicker
            {...control}
            name="next_due"
            min="1900-01-01"
            max={`${Number(today.slice(0, 4)) + 10}-12-31`}
            today={today}
            defaultValue={values.nextDue}
            clearable
            onValueChange={(value) => setHasNext(value !== "")}
          />
        )}
      </FormField>
    </>
  );
}

/** El día o, si no se sabe, el mes y el año, o solo el año. */
function WhenField({
  uid,
  label,
  today,
  fallback,
  values,
  error,
}: {
  uid: string;
  label: string;
  today: string;
  /** Día que ya viene puesto. */
  fallback?: string;
  values: HealthFormValues;
  error?: string;
}) {
  const t = getMessages().health;
  const [exact, setExact] = useState((values.datePrecision ?? "day") === "day");
  const [month, setMonth] = useState(values.dateMonth ?? "");
  const change = (
    <button type="button" className={styles.linkButton} onClick={() => setExact(!exact)}>
      {exact ? t.dayUnknown : t.dayKnown}
    </button>
  );
  if (exact)
    return (
      <div className={styles.when}>
        <input type="hidden" name="date_precision" value="day" />
        <FormField id={`${uid}date_day`} label={label} error={error} required>
          {(control) => (
            <DatePicker
              {...control}
              name="date_day"
              min="1900-01-01"
              max={today}
              today={today}
              defaultValue={values.dateDay ?? fallback}
            />
          )}
        </FormField>
        {change}
      </div>
    );
  return (
    <div className={styles.when}>
      <input type="hidden" name="date_precision" value={month ? "month" : "year"} />
      <div className={styles.parts}>
        <FormField id={`${uid}date_month`} label={<OptionalLabel>{t.month}</OptionalLabel>}>
          {(control) => (
            <Select
              {...control}
              name="date_month"
              defaultValue={month}
              onValueChange={setMonth}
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
              defaultValue={values.dateYear}
            />
          )}
        </FormField>
      </div>
      {change}
    </div>
  );
}
