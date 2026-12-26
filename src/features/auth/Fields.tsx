"use client";

import { type ComponentProps, useId, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { Input, inputToggleClass } from "@/design-system/primitives";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";

export function EmailField({ error, defaultValue }: { error?: string; defaultValue?: string }) {
  const t = getMessages().auth.fields;
  // Único por formulario: Next conserva ocultas las páginas visitadas (p. ej. Entrar y Crear cuenta).
  const id = `${useId()}email`;
  return (
    <FormField id={id} label={t.email} error={error} required>
      {(control) => (
        <Input
          {...control}
          name="email"
          type="email"
          icon="mail"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          autoCapitalize="none"
          maxLength={254}
          defaultValue={defaultValue}
        />
      )}
    </FormField>
  );
}

export function PasswordField({
  error,
  kind,
  label,
  name = "password",
  onBlur,
  onInput,
}: {
  error?: string;
  name?: string;
  label?: string;
  /** `current` al entrar; `new` al crear o cambiar la contraseña; `confirm`, para escribirla otra vez. */
  kind: "current" | "new" | "confirm";
} & Pick<ComponentProps<"input">, "onBlur" | "onInput">) {
  const t = getMessages().auth.fields;
  const id = `${useId()}password`;
  const [visible, setVisible] = useState(false);
  return (
    <FormField
      id={id}
      label={label ?? t.password}
      hint={kind === "new" ? t.passwordHint : undefined}
      error={error}
      required
    >
      {(control) => (
        <Input
          {...control}
          name={name}
          type={visible ? "text" : "password"}
          icon="lock"
          end={
            <button
              type="button"
              className={inputToggleClass}
              aria-pressed={visible}
              aria-label={t.showPassword}
              onClick={() => setVisible((v) => !v)}
            >
              <Icon name={visible ? "eye" : "eyeOff"} />
            </button>
          }
          autoComplete={kind === "current" ? "current-password" : "new-password"}
          minLength={kind === "new" ? 8 : undefined}
          onBlur={onBlur}
          onInput={onInput}
        />
      )}
    </FormField>
  );
}
