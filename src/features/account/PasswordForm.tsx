"use client";

import { useActionState, useEffect, useRef } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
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

export function PasswordForm({ email }: { email: string | null }) {
  const t = getMessages().account.security;
  const [state, action] = useActionState(changePassword, idle);
  const formRef = useRef<HTMLFormElement>(null);
  const { toast, notify } = useToast();
  useFocusResult(formRef, state);
  useEffect(() => {
    if (state.status === "success") notify(state.message);
  }, [state, notify]);

  return (
    <form ref={formRef} action={action} className={styles.form} noValidate>
      {state.status === "error" ? <FormMessage state={state} /> : null}
      {/* Para que el gestor de contraseñas sepa de qué cuenta es la nueva. */}
      <input type="hidden" name="username" autoComplete="username" value={email ?? ""} />
      <div className={styles.fields}>
        <div className={styles.whole}>
          <PasswordField kind="current" name="current" label={t.current} error={state.fieldErrors?.current} />
        </div>
        <PasswordPair label={getMessages().auth.fields.newPassword} errors={state.fieldErrors} />
      </div>
      <p className={styles.muted}>{t.note}</p>
      <div className={styles.actions}>
        <SubmitButton pendingLabel={t.submitting}>
          {t.submit}
        </SubmitButton>
      </div>
      <ToastArea toast={toast} />
    </form>
  );
}
