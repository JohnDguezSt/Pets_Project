"use client";

import { type FormEvent, useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { Stack } from "@/design-system/layout";
import { FormField } from "@/design-system/patterns";
import { Button, ButtonLink, Input } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { PhotoFormState } from "./photo-actions";
import { reducePhoto } from "./reduce-photo";
import styles from "./PhotoForm.module.css";

type Action = (state: PhotoFormState, formData: FormData) => Promise<PhotoFormState>;

type PhotoFormProps = {
  upload: Action;
  /** Solo si ya hay foto. */
  remove?: (state: PhotoFormState) => Promise<PhotoFormState>;
  backHref: string;
};

const idle: PhotoFormState = { status: "idle" };

export function PhotoForm({ upload, remove, backHref }: PhotoFormProps) {
  const t = getMessages().animalPhoto;
  const [state, action, pending] = useActionState(upload, idle);
  const [removeState, removeAction] = useActionState(remove ?? (async () => idle), idle);
  const [preparing, startPreparing] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const id = `${useId()}photo`;
  useFocusResult(formRef, state);

  // Libera la vista previa anterior.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const file = formData.get("photo");
    startPreparing(async () => {
      if (file instanceof File && file.size > 0) {
        formData.set("photo", await reducePhoto(file), "foto.jpg");
      }
      action(formData);
    });
  }

  const busy = pending || preparing;

  return (
    <Stack gap="lg">
      <form ref={formRef} action={action} onSubmit={onSubmit} noValidate>
        <Stack gap="md">
          <FormMessage state={state} />
          <FormField id={id} label={t.field} hint={t.hint} error={state.fieldError} required>
            {(control) => (
              <Input
                {...control}
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  setPreview(file ? URL.createObjectURL(file) : null);
                }}
              />
            )}
          </FormField>
          {preview ? (
            // Vista previa local (blob:), no pasa por la optimización de Next.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={t.preview} className={styles.preview} />
          ) : null}
          <div className={styles.actions}>
            <Button type="submit" loading={busy} loadingLabel={preparing && !pending ? t.preparing : t.submitting}>
              {t.submit}
            </Button>
            <ButtonLink href={backHref} variant="ghost">
              {getMessages().ui.cancel}
            </ButtonLink>
          </div>
        </Stack>
      </form>

      {remove ? (
        <form action={removeAction}>
          <FormMessage state={removeState} />
          <SubmitButton pendingLabel={t.removing} variant="secondary">
            {t.remove}
          </SubmitButton>
        </form>
      ) : null}
    </Stack>
  );
}
