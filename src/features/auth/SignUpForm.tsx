"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { Stack } from "@/design-system/layout";
import { ToastArea, useToast } from "@/design-system/patterns";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import { resendConfirmation, signUp } from "./actions";
import { AuthPage } from "./AuthPage";
import { EmailField } from "./Fields";
import { initialAuthFormState } from "./form-state";
import { PasswordPair } from "./PasswordPair";
import { SentPage } from "./SentPage";

/** «Crear cuenta»; al terminar, toda la pantalla pasa a «Revisa tu correo». */
export function SignUpForm() {
  const t = getMessages().auth.signUp;
  const [state, action] = useActionState(signUp, initialAuthFormState);
  const formRef = useRef<HTMLFormElement>(null);
  const timeZoneRef = useRef<HTMLInputElement>(null);
  useFocusResult(formRef, state);

  // La zona horaria sale del navegador (p. ej. America/Mazatlan). Sin JavaScript
  // queda vacía y la persona podrá elegirla después.
  useEffect(() => {
    if (timeZoneRef.current) {
      timeZoneRef.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
    }
  }, []);

  if (state.status === "success") {
    return (
      <SentPage title={t.sentTitle} text={state.message} action={t.confirmed}>
        {t.notArrived} <Resend email={state.values?.email ?? ""} />
      </SentPage>
    );
  }

  return (
    <AuthPage
      title={t.panelTitle}
      intro={t.intro}
      art={["notebook", "pawPrint"]}
      back={{ href: "/", label: t.back }}
      form={{ icon: "pawPrint", title: t.title }}
      footer={
        <>
          {t.haveAccount} <Link href="/entrar">{t.signIn}</Link>
        </>
      }
    >
      <form ref={formRef} action={action} noValidate>
        <Stack gap="md">
          <FormMessage state={state} />
          <input ref={timeZoneRef} type="hidden" name="time_zone" defaultValue="" />
          <EmailField error={state.fieldErrors?.email} defaultValue={state.values?.email} />
          <PasswordPair errors={state.fieldErrors} />
          <SubmitButton block pendingLabel={t.submitting}>
            {t.submit}
          </SubmitButton>
        </Stack>
      </form>
    </AuthPage>
  );
}

function Resend({ email }: { email: string }) {
  const t = getMessages().auth;
  const [sending, run] = useTransition();
  const { toast, notify } = useToast();
  return (
    <>
      <button
        type="button"
        disabled={sending}
        onClick={() =>
          run(async () => {
            const result = await resendConfirmation(email).catch(() => null);
            notify(result?.message ?? t.errors.unexpected);
          })
        }
      >
        {sending ? t.signUp.resending : t.signUp.resend}
      </button>
      <ToastArea toast={toast} />
    </>
  );
}
