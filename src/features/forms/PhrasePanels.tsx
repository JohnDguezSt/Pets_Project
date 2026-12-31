"use client";

import { useState } from "react";
import { FormField } from "@/design-system/patterns";
import { DatePicker } from "@/design-system/primitives";
import { addDays } from "@/features/treatments/schemas";
import { formatRecordDate } from "@/features/health/format";
import { VetField, useVetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import styles from "./Phrase.module.css";

/** «hoy», «ayer» o «el 12 de marzo de 2026», como sigue en la frase; vacío si no hay día. */
export function dayWords(day: string, today: string): string {
  const t = getMessages().phrase;
  if (!day) return "";
  if (day === today) return t.today;
  if (day === addDays(today, -1)) return t.yesterday;
  return t.onDay(formatRecordDate(day, "day"));
}

/** Un día que ya pasó: hoy y ayer con un toque; cualquier otro, en el calendario. */
export function DayPanel({
  id,
  name,
  label,
  today,
  value,
  error,
  clearable,
  onChange,
  finish,
}: {
  id: string;
  name: string;
  label: string;
  today: string;
  value: string;
  error?: string;
  clearable?: boolean;
  onChange: (day: string) => void;
  /** Se eligió con un toque: no hay más que hacer aquí. */
  finish: () => void;
}) {
  const t = getMessages().phrase;
  /** El calendario guarda su propio valor: cambia al elegir con un toque. */
  const [picker, setPicker] = useState(0);
  return (
    <>
      <div className={styles.chips} role="group" aria-label={label}>
        {[
          { day: today, text: t.todayChip },
          { day: addDays(today, -1), text: t.yesterdayChip },
        ].map(({ day, text }) => (
          <button
            key={day}
            type="button"
            className={styles.chip}
            aria-pressed={value === day}
            onClick={() => {
              onChange(day);
              setPicker((count) => count + 1);
              finish();
            }}
          >
            {text}
          </button>
        ))}
      </div>
      <FormField id={id} label={label} error={error} required={!clearable}>
        {(control) => (
          <DatePicker key={picker} {...control} name={name} min="1900-01-01" max={today} today={today} clearable={clearable} defaultValue={value || undefined} onValueChange={onChange} />
        )}
      </FormField>
    </>
  );
}

/** Quién: los guardados con un toque, o su nombre. */
export function VetPanel({
  id,
  name,
  label,
  placeholder,
  value,
  error,
  hint,
  onChange,
  finish,
}: {
  id: string;
  name: string;
  label: string;
  placeholder?: string;
  value: string;
  error?: string;
  hint?: string;
  onChange: (name: string) => void;
  finish: () => void;
}) {
  const saved = useVetNames().slice(0, 4);
  const [field, setField] = useState(0);
  const pick = (next: string) => {
    onChange(next);
    setField((count) => count + 1);
    finish();
  };
  return (
    <>
      {saved.length > 0 ? (
        <div className={styles.chips} role="group" aria-label={getMessages().vets.field.heading}>
          {saved.map((vet) => (
            <button key={vet} type="button" className={styles.chip} aria-pressed={value === vet} onClick={() => pick(value === vet ? "" : vet)}>
              {vet}
            </button>
          ))}
        </div>
      ) : null}
      <FormField id={id} label={label} hint={hint} error={error}>
        {(control) => <VetField key={field} {...control} name={name} placeholder={placeholder} defaultValue={value} onValueChange={onChange} />}
      </FormField>
    </>
  );
}
