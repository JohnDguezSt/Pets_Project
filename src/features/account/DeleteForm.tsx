"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import { Button, Input } from "@/design-system/primitives";
import { PasswordField } from "@/features/auth/Fields";
import { SheetFoot } from "@/features/documents/Sheet";
import { Boxes } from "@/features/forms/Boxes";
import { FormMessage } from "@/features/forms/FormMessage";
import phrase from "@/features/forms/Phrase.module.css";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { deleteAccount } from "./actions";
import type { DeletionFormState } from "./form-state";

const idle: DeletionFormState = { status: "idle" };

type Lost = {
  /** Cuánto se borra de cada cosa: [3, «mascotas»]. */
  counts: readonly (readonly [number, string])[];
  /** Lo demás que se va con ello. */
  also: string;
};

/** «Eliminar mi cuenta»: la ventana dice qué se borra y pide la contraseña y la palabra. */
export function DeleteAccount({ email, ...lost }: { email: string | null } & Lost) {
  const t = getMessages().account;
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <>
      <Button variant="dangerOutline" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t.data.deleteLink}
      </Button>
      <PetSheet open={open} wide together title={t.deletion.title} locked={pending} onClose={() => setOpen(false)}>
        {/* Solo mientras está abierta: al volver a abrirla empieza vacía. */}
        {open ? <DeleteForm email={email} {...lost} onPending={setPending} onClose={() => setOpen(false)} /> : null}
      </PetSheet>
    </>
  );
}

function DeleteForm({
  email,
  counts,
  also,
  onPending,
  onClose,
}: Lost & {
  email: string | null;
  onPending: (pending: boolean) => void;
  onClose: () => void;
}) {
  const t = getMessages().account.deletion;
  const [state, action, pending] = useActionState(async (previous: DeletionFormState, formData: FormData) => {
    onPending(true);
    try {
      return await deleteAccount(previous, formData);
    } finally {
      onPending(false);
    }
  }, idle);
  // El botón se enciende cuando están la contraseña y la palabra.
  const [complete, setComplete] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const id = useId();
  useFocusResult(formRef, state);

  return (
    <>
      <form
        ref={formRef}
        id={`${id}form`}
        data-free=""
        action={action}
        className={phrase.form}
        noValidate
        onInput={(event) => {
          const data = new FormData(event.currentTarget);
          setComplete(Boolean(data.get("password")) && String(data.get("word")).trim().toUpperCase() === t.word);
        }}
        onReset={() => setComplete(false)}
      >
        <section className={`${phrase.panel} ${styles.lost}`} aria-labelledby={`${id}what`}>
          <h3 id={`${id}what`}>{t.whatTitle}</h3>
          <ul role="list" className={styles.counts} data-many="">
            {counts.map(([count, name]) => (
              <li key={name}>
                <b>{count}</b> {name}
              </li>
            ))}
          </ul>
          <p className={phrase.note}>{also}</p>
        </section>
        <button type="button" className={styles.keepCopy} disabled={pending} onClick={onClose}>
          <span>
            <Icon name="download" />
          </span>
          <span>
            <small>{t.keepTitle}</small> <b>{t.keepLink}</b>
          </span>
          <Icon name="chevronRight" />
        </button>
        {state.status === "error" ? <FormMessage state={state} /> : null}
        <input type="hidden" name="username" autoComplete="username" value={email ?? ""} />
        <Boxes
          problem={state}
          boxes={[
            {
              key: "confirm",
              icon: "lock",
              label: t.confirmTitle,
              text: complete ? t.confirmTitle : "",
              open: true,
              invalid: Boolean(state.fieldErrors),
              panel: (
                <>
                  <PasswordField kind="current" label={t.password} error={state.fieldErrors?.password} />
                  <FormField id={`${id}word`} label={t.wordLabel} error={state.fieldErrors?.word} required>
                    {(control) => <Input {...control} name="word" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} />}
                  </FormField>
                </>
              ),
            },
          ]}
        />
      </form>
      <SheetFoot>
        <Button
          type="submit"
          form={`${id}form`}
          variant="danger"
          aria-disabled={!complete || undefined}
          loading={pending}
          loadingLabel={t.submitting}
        >
          {t.submit}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={onClose}>
          {t.cancel}
        </Button>
      </SheetFoot>
    </>
  );
}
