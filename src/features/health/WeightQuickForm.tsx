"use client";

import { useActionState, useId, useRef, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { DatePicker, Input, RadioGroup, Textarea } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { WeightDetails } from "@/server/health";
import type { HealthField, HealthFormState, HealthFormValues } from "./form-state";
import styles from "./WeightQuickForm.module.css";

/** «Registrar peso» junto a la gráfica (maqueta de escritorio): mismos campos que HealthForm, en corto. */
export function WeightQuickForm({
  action: submit,
  today,
  unit,
}: {
  action: (state: HealthFormState, formData: FormData) => Promise<HealthFormState>;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  /** Unidad del último peso. */
  unit: WeightDetails["unit"];
}) {
  const t = getMessages().health;
  const [state, action] = useActionState(submit, { status: "idle", attempt: 0 });
  const formRef = useRef<HTMLFormElement>(null);
  useFocusResult(formRef, state);
  return (
    <form ref={formRef} action={action} noValidate className={styles.form}>
      <FormMessage state={state} />
      <Fields key={state.attempt} today={today} lastUnit={unit} values={state.values ?? {}} errors={state.fieldErrors ?? {}} />
      <SubmitButton block pendingLabel={t.saving}>
        {t.save.weight}
      </SubmitButton>
    </form>
  );
}

function Fields({
  today,
  lastUnit,
  values,
  errors,
}: {
  today: string;
  lastUnit: WeightDetails["unit"];
  values: HealthFormValues;
  errors: Partial<Record<HealthField, string>>;
}) {
  const t = getMessages().health;
  const uid = useId();
  const [unit, setUnit] = useState<string>(values.unit ?? lastUnit);
  const [more, setMore] = useState(Boolean(values.note) || Boolean(errors.note) || unit !== lastUnit);
  return (
    <>
      <div className={styles.pair}>
        <FormField id={`${uid}value`} label={t.weightPage.valueIn(t.units[unit as keyof typeof t.units] ?? unit)} error={errors.value} required>
          {(control) => (
            <Input
              {...control}
              name="value"
              inputMode="decimal"
              autoComplete="off"
              maxLength={11}
              placeholder="0.0"
              className={styles.number}
              defaultValue={values.value}
            />
          )}
        </FormField>
        <FormField id={`${uid}date`} label={t.measuredOn} error={errors.date} required>
          {(control) => (
            <DatePicker {...control} short name="date_day" min="1900-01-01" max={today} today={today} defaultValue={values.dateDay ?? today} />
          )}
        </FormField>
      </div>
      <input type="hidden" name="date_precision" value="day" />
      <RadioGroup
        id={`${uid}method`}
        name="method"
        legend={<span className="visuallyHidden">{t.method}</span>}
        appearance="chips"
        defaultValue={values.method ?? "scale"}
        options={(["scale", "vet", "estimate"] as const).map((value) => ({ value, label: t.methods[value] }))}
      />
      {more ? (
        <div className={`${styles.more} enter`}>
          <RadioGroup
            id={`${uid}unit`}
            name="unit"
            legend={t.weightUnit}
            appearance="chips"
            defaultValue={unit}
            onValueChange={setUnit}
            options={(["kg", "g", "lb"] as const).map((value) => ({ value, label: t.units[value] }))}
          />
          <FormField
            id={`${uid}note`}
            label={
              <>
                {t.note} <span className={styles.optional}>{t.optional}</span>
              </>
            }
            error={errors.note}
          >
            {(control) => (
              <Textarea {...control} name="note" maxLength={2000} rows={2} placeholder={t.notePlaceholders.weight} defaultValue={values.note} />
            )}
          </FormField>
        </div>
      ) : (
        <>
          <input type="hidden" name="unit" value={unit} />
          <button type="button" className={styles.link} onClick={() => setMore(true)}>
            {t.weightPage.moreOptions}
          </button>
        </>
      )}
    </>
  );
}
