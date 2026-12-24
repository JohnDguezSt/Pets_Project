"use client";

import { type ReactNode, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./Farewell.module.css";
import { type FarewellFormState, type FarewellPrecision, type FarewellValues, WORDS_MAX } from "./form-state";

const PRECISIONS: readonly FarewellPrecision[] = ["day", "month", "year", "none"];

/** Una fecha con la precisión que se sepa: día, mes, año o sin fecha. */
export function DateFields({
  uid,
  prefix = "",
  legend,
  values,
  errors,
  today,
}: {
  uid: string;
  /** Distingue los campos cuando un formulario pide dos fechas. */
  prefix?: string;
  legend: ReactNode;
  values: FarewellValues;
  errors: FarewellFormState["fieldErrors"];
  today: string;
}) {
  const t = getMessages().farewell.form;
  const months = getMessages().animalForm.months;
  const id = (name: string) => `${uid}${prefix}${name}`;
  const [precision, setPrecision] = useState(values.precision);

  let date: ReactNode = null;
  if (precision === "day") {
    date = (
      <FormField id={id("day")} label={t.date} error={errors?.date}>
        {(control) => (
          <DatePicker {...control} name={`${prefix}day`} min="1900-01-01" max={today} today={today} defaultValue={values.day} clearable />
        )}
      </FormField>
    );
  } else if (precision !== "none") {
    date = (
      <div className={styles.dateParts}>
        {precision === "month" ? (
          <FormField id={id("month")} label={t.month} error={errors?.month}>
            {(control) => (
              <Select
                {...control}
                name={`${prefix}month`}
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
        <FormField id={id("year")} label={t.year} error={errors?.year}>
          {(control) => (
            <Input {...control} name={`${prefix}year`} inputMode="numeric" autoComplete="off" maxLength={4} defaultValue={values.year} />
          )}
        </FormField>
      </div>
    );
  }

  return (
    <>
      <RadioGroup
        id={id("precision")}
        name={`${prefix}precision`}
        legend={legend}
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
    </>
  );
}

/** Las palabras de despedida, con lo que llevan escrito. */
export function WordsField({
  id,
  label,
  hint = getMessages().farewell.form.wordsHint,
  placeholder,
  defaultValue,
  error,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  placeholder?: string;
  defaultValue?: string;
  error?: string;
}) {
  const [length, setLength] = useState([...(defaultValue ?? "")].length);
  return (
    <FormField
      id={id}
      label={label}
      hint={
        <span className={styles.counted}>
          <span>{hint}</span>
          <span>
            {length}/{WORDS_MAX}
          </span>
        </span>
      }
      error={error}
    >
      {(control) => (
        <Textarea
          {...control}
          name="words"
          placeholder={placeholder}
          maxLength={WORDS_MAX}
          defaultValue={defaultValue}
          onChange={(event) => setLength([...event.target.value].length)}
        />
      )}
    </FormField>
  );
}
