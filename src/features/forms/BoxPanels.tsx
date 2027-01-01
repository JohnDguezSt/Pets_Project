"use client";

import { useState } from "react";
import { FormField } from "@/design-system/patterns";
import { DatePicker } from "@/design-system/primitives";
import { addDays } from "@/features/treatments/schemas";
import { formatRecordDate } from "@/features/health/format";
import { VetField, useVetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import { Picks } from "./Boxes";
import { Extras } from "./Extras";

/** «Hoy», «Ayer» o «12 de marzo de 2026»; vacío si no hay día. */
export function dayWords(day: string, today: string): string {
  const t = getMessages().boxes;
  if (!day) return "";
  if (day === today) return t.today;
  if (day === addDays(today, -1)) return t.yesterday;
  return formatRecordDate(day, "day");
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
  const t = getMessages().boxes;
  /** El calendario guarda su propio valor: cambia al elegir con un toque. */
  const [picker, setPicker] = useState(0);
  return (
    <>
      <Picks
        label={label}
        value={value}
        options={[
          { value: today, label: t.today },
          { value: addDays(today, -1), label: t.yesterday },
        ]}
        onPick={(day) => {
          onChange(day);
          setPicker((count) => count + 1);
          finish();
        }}
      />
      <FormField id={id} label={<span className="visuallyHidden">{label}</span>} error={error} required={!clearable}>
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
  const [typed, setTyped] = useState(0);
  /** Ya traía uno que no está entre los de un toque. */
  const [other] = useState(value !== "" && !saved.includes(value));
  const pick = (next: string) => {
    onChange(next);
    setTyped((count) => count + 1);
    finish();
  };
  const field = (
    <FormField id={id} label={<span className="visuallyHidden">{label}</span>} hint={hint} error={error}>
      {(control) => <VetField key={typed} {...control} name={name} placeholder={placeholder} defaultValue={value} onValueChange={onChange} />}
    </FormField>
  );
  if (saved.length === 0) return field;
  return (
    <>
      <Picks label={getMessages().vets.field.heading} value={value} options={saved.map((vet) => ({ value: vet, label: vet }))} onPick={(vet) => pick(value === vet ? "" : vet)} />
      <Extras wide items={[{ key: "other", label: getMessages().boxes.otherVet, shown: other || error !== undefined, content: field }]} />
    </>
  );
}
