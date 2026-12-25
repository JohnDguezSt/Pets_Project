"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import { Button, Input, RadioGroup } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { VoidFormState } from "./actions";
import styles from "./VoidDialog.module.css";

const reasons = ["wrong_animal", "mistake", "other"] as const;

/**
 * «Anular» del detalle (maqueta, sección 14): ventana modal que pide el
 * motivo. Nada se borra: el registro queda en el Historial como anulado.
 */
export function VoidDialog({
  action: submit,
  voided = false,
}: {
  action: (state: VoidFormState, formData: FormData) => Promise<VoidFormState>;
  /** Ya se anuló sin salir de la ventana: se cierra y el botón se va. */
  voided?: boolean;
}) {
  const t = getMessages().health;
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(submit, {
    status: "idle",
    attempt: 0,
  });
  const [reason, setReason] = useState<string>("");
  useFocusResult(formRef, state);
  const close = () => dialogRef.current?.close();
  useEffect(() => {
    if (voided) dialogRef.current?.close();
  }, [voided]);

  return (
    <>
      {voided ? null : (
        <Button
          variant="secondary"
          block
          aria-haspopup="dialog"
          onClick={() => dialogRef.current?.showModal()}
        >
          <Icon name="ban" />
          {t.detail.void}
        </Button>
      )}
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={`${uid}title`}
        aria-describedby={`${uid}text`}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <form
          ref={formRef}
          action={action}
          className={styles.content}
          noValidate
        >
          <h2 id={`${uid}title`} className={styles.title}>
            {t.voidDialog.title}
          </h2>
          <p id={`${uid}text`} className={styles.text}>
            {t.voidDialog.text}
          </p>
          <FormMessage state={state} />
          <RadioGroup
            key={state.attempt}
            id={`${uid}reason`}
            name="reason"
            legend={t.voidDialog.why}
            required
            defaultValue={reason || undefined}
            onValueChange={setReason}
            error={state.fieldErrors?.reason}
            options={reasons.map((value) => ({
              value,
              label: t.voidReasons[value],
            }))}
          />
          {reason === "other" ? (
            <FormField
              id={`${uid}note`}
              label={
                <>
                  {t.voidDialog.note} {t.optional}
                </>
              }
              error={state.fieldErrors?.note}
            >
              {(control) => (
                <Input
                  {...control}
                  name="void_note"
                  maxLength={200}
                  autoComplete="off"
                />
              )}
            </FormField>
          ) : null}
          <div className={styles.buttons}>
            <SubmitButton variant="danger" block pendingLabel={t.saving}>
              {t.voidDialog.confirm}
            </SubmitButton>
            <Button variant="ghost" block onClick={close}>
              {t.voidDialog.cancel}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
