"use client";

import { type ReactNode, useActionState, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import {
  Button,
  Checkbox,
  Combobox,
  DatePicker,
  Input,
  RadioGroup,
  Select,
  Textarea,
} from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type {
  HealthField,
  HealthFormState,
  HealthFormValues,
  HealthKind,
} from "./form-state";
import styles from "./HealthForm.module.css";

type HealthFormProps = {
  kind: HealthKind;
  /** Server Action ligada al animal y al tipo. */
  action: (
    state: HealthFormState,
    formData: FormData,
  ) => Promise<HealthFormState>;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  /** Sugerencias de nombres de vacuna según el grupo de cuidado. */
  suggestions?: readonly string[];
  initialValues?: HealthFormValues;
  /** Barra de la pantalla (volver y título). En la ventana no hay. */
  header?: ReactNode;
  /** Va en la ventana del perfil (escritorio): dos columnas y «Cancelar». */
  inWindow?: { onCancel: () => void; previousWeight?: string };
  /** Texto del botón; por defecto «Guardar vacuna/peso/nota». */
  submitLabel?: string;
};

/** Registrar vacuna, peso o nota (maqueta, sección 14): una sola pantalla. */
export function HealthForm({
  kind,
  action: submit,
  today,
  suggestions = [],
  initialValues,
  header,
  inWindow,
  submitLabel,
}: HealthFormProps) {
  const t = getMessages().health;
  const [state, action] = useActionState(submit, {
    status: "idle",
    attempt: 0,
    values: initialValues,
  });
  const formRef = useRef<HTMLFormElement>(null);
  useFocusResult(formRef, state);
  const disclaimer = (
    <p className={styles.info}>
      <Icon name="info" size="sm" />
      {t.disclaimer}
    </p>
  );

  return (
    <div className={inWindow ? styles.window : styles.screen}>
      {header}
      <form ref={formRef} action={action} noValidate className={styles.form}>
        <FormMessage state={state} />
        <Fields
          key={state.attempt}
          kind={kind}
          today={today}
          suggestions={suggestions}
          values={state.values ?? {}}
          errors={state.fieldErrors ?? {}}
          inWindow={inWindow !== undefined}
          previousWeight={inWindow?.previousWeight}
        />
        {kind === "vaccine" && !inWindow ? disclaimer : null}
        <div className={styles.actions}>
          {inWindow ? (
            <>
              {kind === "vaccine" ? disclaimer : null}
              <Button variant="secondary" onClick={inWindow.onCancel}>
                {getMessages().ui.cancel}
              </Button>
            </>
          ) : null}
          <SubmitButton block="mobile" pendingLabel={t.saving}>
            {submitLabel ?? t.save[kind]}
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}

type FieldsProps = {
  kind: HealthKind;
  today: string;
  suggestions: readonly string[];
  values: HealthFormValues;
  errors: Partial<Record<HealthField, string>>;
  inWindow: boolean;
  previousWeight?: string;
};

function Fields({ kind, today, suggestions, values, errors, inWindow, previousWeight }: FieldsProps) {
  const t = getMessages().health;
  const uid = useId();
  const id = (name: string) => `${uid}${name}`;
  const [precision, setPrecision] = useState(values.datePrecision ?? "day");
  const [hasNext, setHasNext] = useState(values.hasNext ?? false);
  const [unit, setUnit] = useState(values.unit ?? "kg");

  const optional = <span className={styles.optional}>{t.optional}</span>;
  const dateLabel = kind === "vaccine" ? t.appliedWhen : t.noteWhen;
  const dayLabel = {
    vaccine: t.appliedOn,
    weight: t.measuredOn,
    note: t.noteOn,
  }[kind];
  const monthError =
    errors.date === t.validation.monthRequired ? errors.date : undefined;
  const yearError =
    precision !== "day" && !monthError ? errors.date : undefined;
  // Peso y nota suelen ser de hoy; la vacuna se copia de la cartilla.
  const defaultDay = values.dateDay ?? (kind === "vaccine" ? undefined : today);

  const noteField = (
    <FormField
      id={id("note")}
      label={
        kind === "note" ? (
          t.noteBody
        ) : (
          <>
            {t.note} {optional}
          </>
        )
      }
      error={errors.note}
      required={kind === "note"}
    >
      {(control) => (
        <Textarea
          {...control}
          name="note"
          maxLength={2000}
          rows={kind === "note" ? 6 : inWindow ? 2 : 3}
          placeholder={kind === "note" && !inWindow ? undefined : t.notePlaceholders[kind]}
          defaultValue={values.note}
        />
      )}
    </FormField>
  );

  const administeredBy = (
    <FormField
      id={id("administered_by")}
      label={
        <>
          {t.administeredBy} {optional}
        </>
      }
      error={errors.administeredBy}
    >
      {(control) => (
        <Input
          {...control}
          name="administered_by"
          autoComplete="off"
          maxLength={120}
          placeholder={inWindow ? t.administeredByExample : undefined}
          defaultValue={values.administeredBy}
        />
      )}
    </FormField>
  );
  const nextDue = (
    <FormField
      id={id("next_due")}
      label={inWindow ? <>{t.nextDue} {optional}</> : t.nextDue}
      hint={t.nextDueHint}
      error={errors.nextDue}
      required={!inWindow}
    >
      {(control) => (
        <DatePicker
          {...control}
          name="next_due"
          min="1900-01-01"
          max={`${Number(today.slice(0, 4)) + 10}-12-31`}
          today={today}
          defaultValue={values.nextDue}
          clearable={inWindow}
          onValueChange={inWindow ? (value) => setHasNext(value !== "") : undefined}
        />
      )}
    </FormField>
  );

  return (
    <>
      {kind === "note" ? noteField : null}

      {kind === "vaccine" ? (
        <FormField
          id={id("vaccine_name")}
          label={t.vaccineName}
          hint={inWindow ? undefined : t.vaccineNameHint}
          error={errors.vaccineName}
          required
        >
          {(control) => (
            <Combobox
              {...control}
              name="vaccine_name"
              maxLength={80}
              placeholder={inWindow ? t.vaccineNameHint.replace(/\.$/, "") : undefined}
              suggestions={suggestions}
              defaultValue={values.vaccineName}
            />
          )}
        </FormField>
      ) : null}
      {kind === "vaccine" && inWindow ? administeredBy : null}

      {kind === "weight" ? (
        <div className={styles.group}>
          <FormField
            id={id("value")}
            label={t.weightValue}
            error={errors.value}
            required
          >
            {(control) => (
              <Input
                {...control}
                name="value"
                inputMode="decimal"
                autoComplete="off"
                maxLength={11}
                placeholder={inWindow ? "0.0" : undefined}
                className={styles.bigNumber}
                defaultValue={values.value}
                end={
                  <span className={styles.unitSuffix}>
                    {t.units[unit as keyof typeof t.units] ?? unit}
                  </span>
                }
              />
            )}
          </FormField>
          <RadioGroup
            id={id("unit")}
            name="unit"
            legend={t.weightUnit}
            appearance="chips"
            defaultValue={unit}
            onValueChange={setUnit}
            options={(["kg", "g", "lb"] as const).map((value) => ({
              value,
              label: t.units[value],
            }))}
          />
          {previousWeight ? <p className={styles.previous}>{previousWeight}</p> : null}
        </div>
      ) : null}

      {kind === "weight" ? (
        // Maqueta, sección 14: el peso solo pide el día (por defecto, hoy).
        <div className={styles.group}>
          <FormField
            id={id("date_day")}
            label={t.measuredOn}
            error={errors.date}
            required
          >
            {(control) => (
              <>
                <input type="hidden" name="date_precision" value="day" />
                <DatePicker
                  {...control}
                  name="date_day"
                  min="1900-01-01"
                  max={today}
                  today={today}
                  defaultValue={defaultDay}
                />
              </>
            )}
          </FormField>
          <RadioGroup
            id={id("method")}
            name="method"
            legend={t.method}
            appearance="chips"
            defaultValue={values.method ?? "scale"}
            options={(["scale", "vet", "estimate"] as const).map((value) => ({
              value,
              label: t.methods[value],
            }))}
          />
        </div>
      ) : (
        <div className={styles.dateRow}>
          {inWindow && precision === "day" ? (
            <input type="hidden" name="date_precision" value="day" />
          ) : (
            <FormField id={id("date_precision")} label={dateLabel}>
              {(control) => (
                <Select
                  {...control}
                  name="date_precision"
                  defaultValue={precision}
                  onValueChange={setPrecision}
                  options={(["day", "month", "year"] as const).map((value) => ({
                    value,
                    label: t.dateOptions[value],
                  }))}
                />
              )}
            </FormField>
          )}
          {precision === "day" ? (
            <FormField
              id={id("date_day")}
              label={dayLabel}
              hint={
                inWindow ? (
                  <>
                    {t.dayUnknown}{" "}
                    <button type="button" className={styles.linkButton} onClick={() => setPrecision("month")}>
                      {t.dayUnknownAction}
                    </button>
                  </>
                ) : undefined
              }
              error={errors.date}
              required
            >
              {(control) => (
                <DatePicker
                  {...control}
                  name="date_day"
                  min="1900-01-01"
                  max={today}
                  today={today}
                  defaultValue={defaultDay}
                />
              )}
            </FormField>
          ) : (
            <div className={styles.dateParts}>
              {precision === "month" ? (
                <FormField
                  id={id("date_month")}
                  label={t.month}
                  error={monthError}
                  required
                >
                  {(control) => (
                    <Select
                      {...control}
                      name="date_month"
                      defaultValue={values.dateMonth ?? ""}
                      placeholder={t.monthPlaceholder}
                      options={getMessages().animalForm.months.map(
                        (month, index) => ({
                          value: String(index + 1),
                          label: month.charAt(0).toUpperCase() + month.slice(1),
                        }),
                      )}
                    />
                  )}
                </FormField>
              ) : null}
              <FormField
                id={id("date_year")}
                label={t.year}
                hint={t.yearHint}
                error={yearError}
                required
              >
                {(control) => (
                  <Input
                    {...control}
                    name="date_year"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    pattern="[0-9]{4}"
                    defaultValue={values.dateYear}
                  />
                )}
              </FormField>
            </div>
          )}
        </div>
      )}

      {kind === "vaccine" && inWindow ? (
        <>
          {/* Aquí basta con poner la fecha: no hay casilla que marcar antes. */}
          {hasNext ? <input type="hidden" name="has_next" value="on" /> : null}
          {nextDue}
        </>
      ) : null}
      {kind === "vaccine" && !inWindow ? (
        <>
          <Checkbox
            id={id("has_next")}
            name="has_next"
            label={t.hasNext}
            defaultChecked={hasNext}
            onChange={(event) => setHasNext(event.currentTarget.checked)}
          />
          {hasNext ? nextDue : null}
          {administeredBy}
        </>
      ) : null}

      {kind === "note" ? null : noteField}
    </>
  );
}
