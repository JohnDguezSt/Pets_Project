"use client";

import { type FormEvent, useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { Stack } from "@/design-system/layout";
import { Icon } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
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
  /** Enlace bajo «Guardar foto»: «Cancelar» o, en el alta, «Omitir por ahora». */
  secondary: { href: string; label: string };
  /** Texto bajo la zona de subida (en el alta). */
  note?: string;
};

const idle: PhotoFormState = { status: "idle" };

export function PhotoForm({ upload, remove, secondary, note }: PhotoFormProps) {
  const t = getMessages().animalPhoto;
  const [state, action, pending] = useActionState(upload, idle);
  const [removeState, removeAction] = useActionState(remove ?? (async () => idle), idle);
  const [preparing, startPreparing] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const id = `${useId()}photo`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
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
          {/* Zona de subida: toda la tarjeta es la etiqueta del campo de archivo nativo. */}
          <div className={styles.drop} data-error={state.fieldError ? true : undefined}>
            <input
              id={id}
              className={styles.file}
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              aria-invalid={state.fieldError ? true : undefined}
              aria-describedby={[hintId, state.fieldError ? errorId : null].filter(Boolean).join(" ")}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                setPreview(file ? URL.createObjectURL(file) : null);
              }}
            />
            <label htmlFor={id} className={styles.dropLabel}>
              <span className={styles.dropIcon}>
                <Icon name="camera" />
              </span>
              <span className={styles.dropTitle}>{t.field}</span>
              <span id={hintId} className={styles.dropHint} aria-hidden="true">
                {t.hint}
              </span>
            </label>
          </div>
          {state.fieldError ? (
            <p id={errorId} className={styles.error}>
              <Icon name="danger" size="sm" />
              {state.fieldError}
            </p>
          ) : null}
          {note ? <p className={styles.note}>{note}</p> : null}
          {preview ? (
            // Vista previa local (blob:), no pasa por la optimización de Next.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={t.preview} className={styles.preview} />
          ) : null}
          <div className={styles.actions}>
            <Button
              type="submit"
              block="mobile"
              loading={busy}
              loadingLabel={preparing && !pending ? t.preparing : t.submitting}
            >
              {t.submit}
            </Button>
            <ButtonLink href={secondary.href} variant="ghost" block="mobile">
              {secondary.label}
            </ButtonLink>
          </div>
        </Stack>
      </form>

      {remove ? (
        <form action={removeAction}>
          <FormMessage state={removeState} />
          <SubmitButton block pendingLabel={t.removing} variant="secondary">
            {t.remove}
          </SubmitButton>
        </form>
      ) : null}
    </Stack>
  );
}
