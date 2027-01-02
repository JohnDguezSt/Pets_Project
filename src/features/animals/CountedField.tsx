"use client";

import { useState } from "react";
import { FormField } from "@/design-system/patterns";
import { Textarea } from "@/design-system/primitives";
import { OptionalLabel } from "./KindFields";

/** Texto de varios renglones con lo que lleva escrito: señas o alergias. */
export function CountedField({
  id,
  name,
  label,
  placeholder,
  hint,
  max,
  defaultValue = "",
  error,
}: {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  hint?: string;
  max: number;
  defaultValue?: string;
  error?: string;
}) {
  const [length, setLength] = useState(defaultValue.replace(/\r\n?/g, "\n").length);
  return (
    <FormField id={id} label={<OptionalLabel>{label}</OptionalLabel>} hint={hint} error={error}>
      {(control) => (
        <Textarea
          {...control}
          name={name}
          placeholder={placeholder}
          maxLength={max}
          count={length}
          defaultValue={defaultValue}
          onChange={(event) => setLength(event.target.value.length)}
        />
      )}
    </FormField>
  );
}
