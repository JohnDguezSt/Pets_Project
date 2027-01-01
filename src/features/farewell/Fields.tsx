"use client";

import { type ReactNode, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { OptionalLabel } from "@/features/animals/KindFields";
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
  brief = false,
  boxed = false,
}: {
  uid: string;
  /** Distingue los campos cuando un formulario pide dos fechas. */
  prefix?: string;
  legend: string;
  values: FarewellValues;
  errors: FarewellFormState["fieldErrors"];
  today: string;
  /** Empieza pidiendo solo el año; quien sepa más puede decirlo. */
  brief?: boolean;
  /** Dentro de un cuadro que ya hace la pregunta: las cuatro opciones en un renglón. */
  boxed?: boolean;
}) {
  const t = getMessages().farewell.form;
  const months = getMessages().animalForm.months;
  const id = (name: string) => `${uid}${prefix}${name}`;
  const [precision, setPrecision] = useState(values.precision);
  const [asking, setAsking] = useState(!brief || values.precision !== "year");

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
                placeholder={boxed ? t.monthPick : getMessages().animalForm.speciesListPlaceholder}
                options={months.map((month, index) => ({
                  value: String(index + 1),
                  label: month.charAt(0).toUpperCase() + month.slice(1),
                }))}
              />
            )}
          </FormField>
        ) : null}
        <FormField id={id("year")} label={asking ? t.year : <OptionalLabel>{legend}</OptionalLabel>} error={errors?.year}>
          {(control) => (
            <Input
              {...control}
              name={`${prefix}year`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder={asking ? today.slice(0, 4) : t.year}
              defaultValue={values.year}
            />
          )}
        </FormField>
      </div>
    );
  }

  if (!asking) {
    return (
      <div className={styles.brief}>
        <input type="hidden" name={`${prefix}precision`} value="year" />
        {date}
        <button type="button" className={styles.more} onClick={() => setAsking(true)}>
          {t.knowMore}
        </button>
      </div>
    );
  }
  return (
    <div className={`${styles.dates} enterCalm`}>
      <RadioGroup
        id={id("precision")}
        name={`${prefix}precision`}
        legend={boxed ? <span className="visuallyHidden">{legend}</span> : brief ? legend : t.howMuch}
        appearance={boxed ? "boxes" : "chips"}
        columns={boxed ? 4 : undefined}
        defaultValue={precision}
        onValueChange={(value) => setPrecision(PRECISIONS.find((option) => option === value) ?? "none")}
        options={PRECISIONS.map((value) => ({ value, label: t.precisions[value] }))}
      />
      {date ? (
        <div key={precision} className={`${boxed ? "" : styles.date} enterCalm`}>
          {date}
        </div>
      ) : null}
    </div>
  );
}

/** Las palabras de despedida, con lo que llevan escrito. */
export function WordsField({
  id,
  label,
  placeholder,
  defaultValue,
  error,
  boxed = false,
  onChange,
}: {
  id: string;
  label: string;
  placeholder?: string;
  defaultValue?: string;
  error?: string;
  /** Dentro de un cuadro que ya las pide. */
  boxed?: boolean;
  onChange?: (words: string) => void;
}) {
  const [length, setLength] = useState([...(defaultValue ?? "")].length);
  return (
    <FormField id={id} label={boxed ? <span className="visuallyHidden">{label}</span> : <OptionalLabel>{label}</OptionalLabel>} hint={getMessages().farewell.form.wordsHint} error={error}>
      {(control) => (
        <Textarea
          {...control}
          name="words"
          placeholder={placeholder}
          maxLength={WORDS_MAX}
          count={length}
          defaultValue={defaultValue}
          onChange={(event) => {
            setLength([...event.target.value].length);
            onChange?.(event.target.value);
          }}
        />
      )}
    </FormField>
  );
}
