"use client";

import { type ReactNode, useActionState, useId, useRef, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { ButtonLink, DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import { farewell } from "./actions";
import styles from "./Farewell.module.css";
import { type FarewellFormState, type FarewellPrecision, type FarewellValues, WORDS_MAX } from "./form-state";
import { Points } from "./Points";
import type { Them } from "./them";

const PRECISIONS: readonly FarewellPrecision[] = ["day", "month", "year", "none"];

/** «Despedir a…» y, después, «Editar fecha y palabras» (maqueta del hito 5). Todo es opcional. */
export function FarewellForm({
  animalId,
  them,
  initial,
  editing,
  today,
  cancelHref,
}: {
  animalId: string;
  them: Them;
  initial: FarewellValues;
  /** Ya se despidió: solo corrige los datos. */
  editing: boolean;
  /** Hoy para la persona (AAAA-MM-DD). */
  today: string;
  cancelHref: string;
}) {
  const t = getMessages().farewell.form;
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<FarewellFormState, FormData>(farewell.bind(null, animalId), {
    status: "idle",
    values: initial,
    attempt: 0,
  });
  useFocusResult(formRef, state);

  const buttons = (
    <div className={styles.actions}>
      <SubmitButton block="mobile" pendingLabel={t.saving}>
        {t.save}
      </SubmitButton>
      <ButtonLink href={cancelHref} variant="secondary" block="mobile">
        {editing ? getMessages().ui.cancel : t.notNow}
      </ButtonLink>
    </div>
  );

  return (
    <form ref={formRef} action={action} noValidate className={styles.two}>
      <section className={styles.card}>
        {editing ? null : <p className={styles.muted}>{t.intro}</p>}
        <FormMessage state={state} />
        <Fields key={state.attempt} state={state} them={them} today={today} />
        {editing ? buttons : null}
      </section>
      {editing ? null : (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{t.nextTitle}</h2>
          <Points items={t.next} />
          {buttons}
        </section>
      )}
    </form>
  );
}

function Fields({ state, them, today }: { state: FarewellFormState; them: Them; today: string }) {
  const t = getMessages().farewell.form;
  const months = getMessages().animalForm.months;
  const uid = useId();
  const { values, fieldErrors: errors } = state;
  const [precision, setPrecision] = useState(values.precision);
  const [length, setLength] = useState([...(values.words ?? "")].length);

  let date: ReactNode = null;
  if (precision === "day") {
    date = (
      <FormField id={`${uid}day`} label={t.date} error={errors?.date}>
        {(control) => (
          <DatePicker {...control} name="day" min="1900-01-01" max={today} today={today} defaultValue={values.day} clearable />
        )}
      </FormField>
    );
  } else if (precision !== "none") {
    date = (
      <div className={styles.dateParts}>
        {precision === "month" ? (
          <FormField id={`${uid}month`} label={t.month} error={errors?.month}>
            {(control) => (
              <Select
                {...control}
                name="month"
                defaultValue={values.month ?? ""}
                placeholder={getMessages().animalForm.speciesListPlaceholder}
                options={months.map((month, index) => ({
                  value: String(index + 1),
                  label: month.charAt(0).toUpperCase() + month.slice(1),
                }))}
              />
            )}
          </FormField>
        ) : null}
        <FormField id={`${uid}year`} label={t.year} error={errors?.year}>
          {(control) => (
            <Input {...control} name="year" inputMode="numeric" autoComplete="off" maxLength={4} defaultValue={values.year} />
          )}
        </FormField>
      </div>
    );
  }

  return (
    <>
      <RadioGroup
        id={`${uid}precision`}
        name="precision"
        legend={t.when}
        appearance="segments"
        defaultValue={precision}
        onValueChange={(value) => setPrecision(PRECISIONS.find((option) => option === value) ?? "none")}
        options={PRECISIONS.map((value) => ({ value, label: t.precisions[value] }))}
      />
      {date ? (
        <div key={precision} className="enterCalm">
          {date}
        </div>
      ) : null}
      <FormField
        id={`${uid}words`}
        label={t.words(them)}
        hint={
          <span className={styles.counted}>
            <span>{t.wordsHint}</span>
            <span>
              {length}/{WORDS_MAX}
            </span>
          </span>
        }
        error={errors?.words}
      >
        {(control) => (
          <Textarea
            {...control}
            name="words"
            maxLength={WORDS_MAX}
            defaultValue={values.words}
            onChange={(event) => setLength([...event.target.value].length)}
          />
        )}
      </FormField>
    </>
  );
}
