"use client";

import { useActionState, useRef } from "react";
import { Stack } from "@/design-system/layout";
import { getMessages } from "@/i18n";
import { updatePassword } from "./actions";
import { initialAuthFormState } from "./form-state";
import { FormMessage } from "@/features/forms/FormMessage";
import { PasswordPair } from "./PasswordPair";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";

export function NewPasswordForm() {
  const t = getMessages().auth;
  const [state, action] = useActionState(updatePassword, initialAuthFormState);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusResult(formRef, state);

  return (
    <form ref={formRef} data-free="" action={action} noValidate>
      <Stack gap="md">
        <FormMessage state={state} />
        <PasswordPair label={t.fields.newPassword} errors={state.fieldErrors} />
        <SubmitButton block pendingLabel={t.newPassword.submitting}>{t.newPassword.submit}</SubmitButton>
      </Stack>
    </form>
  );
}
