"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { Stack } from "@/design-system/layout";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import { requestPasswordReset } from "./actions";
import { AuthPage } from "./AuthPage";
import { EmailField } from "./Fields";
import { initialAuthFormState } from "./form-state";
import { SentPage } from "./SentPage";

/** «Recuperar contraseña»; al enviar, toda la pantalla pasa a «Revisa tu correo». */
export function ResetRequestForm() {
  const t = getMessages().auth.reset;
  const [state, action] = useActionState(requestPasswordReset, initialAuthFormState);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusResult(formRef, state);

  if (state.status === "success") {
    return (
      <SentPage title={t.sentTitle} text={state.message} action={t.back}>
        {t.notArrived}
      </SentPage>
    );
  }

  return (
    <AuthPage
      title={t.title}
      intro={t.intro}
      art={["lock", "mail"]}
      back={{ href: "/entrar", label: t.back }}
      form={{ icon: "lock", title: t.submit }}
      footer={<Link href="/entrar">{t.back}</Link>}
    >
      <form ref={formRef} action={action} noValidate>
        <Stack gap="md">
          <FormMessage state={state} />
          <EmailField error={state.fieldErrors?.email} defaultValue={state.values?.email} />
          <SubmitButton block pendingLabel={t.submitting}>
            {t.submit}
          </SubmitButton>
        </Stack>
      </form>
    </AuthPage>
  );
}
