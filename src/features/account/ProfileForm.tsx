"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { FormField, ToastArea, useToast } from "@/design-system/patterns";
import { Input, Select } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { saveProfile } from "./actions";
import type { ProfileFormState } from "./form-state";
import { timeZoneOptions } from "./time-zones";

const idle: ProfileFormState = { status: "idle" };

export function ProfileForm({ name, timeZone, email }: { name: string; timeZone: string; email: string | null }) {
  const t = getMessages().account;
  const id = useId();
  const [state, action] = useActionState(saveProfile, idle);
  // Controlado: React vacía los campos al enviar y aquí lo escrito debe quedarse.
  const [draft, setDraft] = useState(name);
  const formRef = useRef<HTMLFormElement>(null);
  const { toast, notify } = useToast();
  useFocusResult(formRef, state);
  useEffect(() => {
    if (state.status === "success") notify(t.saved);
  }, [state, notify, t.saved]);

  return (
    <form ref={formRef} action={action} className={styles.form} noValidate>
      <FormMessage state={state} />
      <div className={styles.fields}>
      <FormField id={`${id}name`} label={t.profile.name} hint={t.profile.nameHint} error={state.fieldErrors?.name}>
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
      <FormField id={`${id}zone`} label={t.profile.timeZone} hint={t.profile.timeZoneHint} error={state.fieldErrors?.timeZone}>
        {(control) => <Select {...control} name="timeZone" options={timeZoneOptions(timeZone)} defaultValue={timeZone} />}
      </FormField>
      {email ? (
        <dl className={styles.readOnly}>
          <dt>{t.profile.email}</dt>
          <dd className={styles.readOnlyValue}>
            <span>{email}</span>
            <Icon name="lock" />
          </dd>
          <dd className={styles.muted}>{t.profile.emailHint}</dd>
        </dl>
      ) : null}
      </div>
      <div className={styles.actions}>
        <SubmitButton pendingLabel={t.profile.submitting}>
          {t.profile.submit}
        </SubmitButton>
      </div>
      <ToastArea toast={toast} />
    </form>
  );
}
