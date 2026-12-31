"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Block, FormField } from "@/design-system/patterns";
import { Button, Input } from "@/design-system/primitives";
import { PasswordField } from "@/features/auth/Fields";
import { Sheet, sheetColumns, SheetFoot } from "@/features/documents/Sheet";
import { FormMessage } from "@/features/forms/FormMessage";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { deleteAccount } from "./actions";
import type { DeletionFormState } from "./form-state";

const idle: DeletionFormState = { status: "idle" };

/** «Eliminar mi cuenta»: la ventana dice qué se borra y pide la contraseña y la palabra. */
export function DeleteAccount({ email, items }: { email: string | null; items: readonly string[] }) {
  const t = getMessages().account;
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <>
      <Button variant="dangerOutline" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t.data.deleteLink}
      </Button>
      <Sheet open={open} wide icon="trash" kicker={t.deletion.kicker} title={t.deletion.title} locked={pending} onClose={() => setOpen(false)}>
        {/* Solo mientras está abierta: al volver a abrirla empieza vacía. */}
        {open ? <DeleteForm email={email} items={items} onPending={setPending} onClose={() => setOpen(false)} /> : null}
      </Sheet>
    </>
  );
}

function DeleteForm({
  email,
  items,
  onPending,
  onClose,
}: {
  email: string | null;
  items: readonly string[];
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
      <div className={sheetColumns}>
        <Block tone="accent" title={t.whatTitle} id={`${id}what`}>
          <ul role="list" className={styles.lost}>
            {items.map((item) => (
              <li key={item} className={styles.lostItem}>
                <Icon name="x" />
                {item}
              </li>
            ))}
          </ul>
          <button type="button" className={styles.link} disabled={pending} onClick={onClose}>
            {t.keepLink}
          </button>
        </Block>
        <Block tone="tint">
          <form
            ref={formRef}
            id={`${id}form`}
            data-free=""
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
            <FormField id={`${id}word`} label={t.wordLabel} error={state.fieldErrors?.word} required>
              {(control) => (
                <Input {...control} name="word" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} />
              )}
            </FormField>
          </form>
        </Block>
      </div>
      <SheetFoot>
        <Button variant="ghost" disabled={pending} onClick={onClose}>
          {t.cancel}
        </Button>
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
      </SheetFoot>
    </>
  );
}
