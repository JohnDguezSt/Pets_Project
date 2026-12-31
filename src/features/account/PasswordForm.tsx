"use client";

import { useActionState, useRef } from "react";
import { PasswordField } from "@/features/auth/Fields";
import { PasswordPair } from "@/features/auth/PasswordPair";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { changePassword } from "./actions";
import type { PasswordFormState } from "./form-state";

const idle: PasswordFormState = { status: "idle" };

export function PasswordForm({
  email,
  onDone,
  onPending,
}: {
  email: string | null;
  /** Ya cambió: el mensaje para la persona. */
  onDone: (message: string) => void;
  onPending?: (pending: boolean) => void;
}) {
  const t = getMessages().account.security;
  const [state, action] = useActionState(async (previous: PasswordFormState, formData: FormData) => {
    onPending?.(true);
    try {
      const next = await changePassword(previous, formData);
      if (next.status === "success") onDone(next.message ?? t.changed);
      return next;
    } finally {
      onPending?.(false);
    }
  }, idle);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusResult(formRef, state);

  return (
    <form ref={formRef} data-free="" action={action} className={styles.form} noValidate>
      {state.status === "error" ? <FormMessage state={state} /> : null}
      {/* Para que el gestor de contraseñas sepa de qué cuenta es la nueva. */}
      <input type="hidden" name="username" autoComplete="username" value={email ?? ""} />
      <PasswordField kind="current" name="current" label={t.current} error={state.fieldErrors?.current} />
      <PasswordPair label={getMessages().auth.fields.newPassword} errors={state.fieldErrors} />
      <div className={styles.actions}>
        <SubmitButton pendingLabel={t.submitting}>{t.submit}</SubmitButton>
      </div>
    </form>
  );
}
