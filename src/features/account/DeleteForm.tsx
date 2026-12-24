"use client";

import { useActionState, useId, useRef, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { Button, ButtonLink, Input } from "@/design-system/primitives";
import { PasswordField } from "@/features/auth/Fields";
import { FormMessage } from "@/features/forms/FormMessage";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { deleteAccount } from "./actions";
import type { DeletionFormState } from "./form-state";

const idle: DeletionFormState = { status: "idle" };

/** Contraseña y la palabra ELIMINAR; el botón se enciende cuando están las dos. */
export function DeleteForm({ email }: { email: string | null }) {
  const t = getMessages().account.deletion;
  const [state, action, pending] = useActionState(deleteAccount, idle);
  const [complete, setComplete] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const wordId = useId();
  useFocusResult(formRef, state);

  return (
    <form
      ref={formRef}
      action={action}
      className={styles.form}
      noValidate
      onInput={(event) => {
        const data = new FormData(event.currentTarget);
        setComplete(Boolean(data.get("password")) && String(data.get("word")).trim().toUpperCase() === t.word);
      }}
      onReset={() => setComplete(false)}
    >
      {state.status === "error" ? <FormMessage state={state} /> : null}
      <input type="hidden" name="username" autoComplete="username" value={email ?? ""} />
      <PasswordField kind="current" label={t.password} error={state.fieldErrors?.password} />
      <FormField id={wordId} label={t.wordLabel} error={state.fieldErrors?.word} required>
        {(control) => (
          <Input {...control} name="word" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} />
        )}
      </FormField>
      <div className={styles.actions}>
        <Button
          type="submit"
          variant="danger"
          block="mobile"
          aria-disabled={!complete || undefined}
          loading={pending}
          loadingLabel={t.submitting}
        >
          {t.submit}
        </Button>
        {pending ? null : (
          <ButtonLink href="/cuenta/datos" variant="secondary" block="mobile">
            {t.cancel}
          </ButtonLink>
        )}
      </div>
    </form>
  );
}
