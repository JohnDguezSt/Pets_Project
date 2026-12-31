"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { FormField, InfoName, ToastArea, useToast } from "@/design-system/patterns";
import { Input } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { settle } from "@/features/forms/unsaved";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { saveProfile } from "./actions";
import type { ProfileFormState } from "./form-state";
import { RemovePhoto } from "./RemovePhoto";

const idle: ProfileFormState = { status: "idle" };

/** Tu nombre y tu correo. La hora se guarda aparte, al elegirla (TimeCard). */
export function ProfileForm({ name, email, hasPhoto }: { name: string; email: string | null; hasPhoto: boolean }) {
  const t = getMessages().account;
  const id = useId();
  const [state, action] = useActionState(saveProfile, idle);
  // Controlado: React vacía los campos al enviar y aquí lo escrito debe quedarse.
  const [draft, setDraft] = useState(name);
  const formRef = useRef<HTMLFormElement>(null);
  const { toast, notify } = useToast();
  useFocusResult(formRef, state);
  useEffect(() => {
    if (state.status !== "success") return;
    settle(formRef.current);
    notify(t.saved);
  }, [state, notify, t.saved]);

  return (
    <form ref={formRef} action={action} className={styles.form} noValidate>
      <FormMessage state={state} />
      <FormField id={`${id}name`} label={t.profile.name} error={state.fieldErrors?.name}>
        {(control) => (
          <Input
            {...control}
            name="name"
            value={draft}
            maxLength={80}
            autoComplete="given-name"
            onChange={(event) => setDraft(event.currentTarget.value)}
          />
        )}
      </FormField>
      {email ? (
        <dl className={styles.readOnly}>
          <dt>
            <InfoName name={t.profile.email} label={t.moreAbout(t.profile.email)} text={t.profile.emailHint} />
          </dt>
          <dd className={styles.readOnlyValue}>
            <span>{email}</span>
            <Icon name="lock" />
          </dd>
        </dl>
      ) : null}
      <div className={styles.actions}>
        <SubmitButton pendingLabel={t.profile.submitting}>
          {t.profile.submit}
        </SubmitButton>
        {hasPhoto ? <RemovePhoto /> : null}
      </div>
      <ToastArea toast={toast} />
    </form>
  );
}
