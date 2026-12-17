"use client";

import {
  type FormEvent,
  useActionState,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { Stack } from "@/design-system/layout";
import { Icon } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import { type Crop, centeredCrop } from "./crop";
import { PhotoCropper } from "./PhotoCropper";
import type { PhotoFormState } from "./photo-actions";
import { type EditablePhoto, openPhoto, prepareUpload, reducePhoto, rotatePhoto } from "./reduce-photo";
import { Stepper } from "./Stepper";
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
  /** Paso 4 del alta: textos del indicador antes y durante el encuadre. */
  step?: { saved: string; framing: string };
  /** Enlace (firmado) de la foto guardada, para volver a encuadrarla. */
  currentSource?: string;
};

const idle: PhotoFormState = { status: "idle" };

export function PhotoForm({ upload, remove, secondary, note, step, currentSource }: PhotoFormProps) {
  const t = getMessages().animalPhoto;
  const [state, action, pending] = useActionState(upload, idle);
  const [removeState, removeAction] = useActionState(remove ?? (async () => idle), idle);
  const [preparing, startPreparing] = useTransition();
  const [opening, startOpening] = useTransition();
  const [photo, setPhoto] = useState<EditablePhoto | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const [notEditable, setNotEditable] = useState(false);
  const [reframeFailed, setReframeFailed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = `${useId()}photo`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  useFocusResult(formRef, state);

  // Libera la foto anterior del editor.
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  const onCropChange = useCallback((update: (crop: Crop) => Crop) => setCrop(update), []);

  function show(next: EditablePhoto | null) {
    setPhoto(next);
    setNotEditable(!next);
    if (next) setCrop(centeredCrop(next));
  }

  function onFileChange(file: File | undefined) {
    if (!file) {
      setPhoto(null);
      setNotEditable(false);
      return;
    }
    startOpening(async () => show(await openPhoto(file)));
  }

  /** Abre en el editor la foto ya guardada. */
  function onReframe() {
    if (!currentSource) return;
    setReframeFailed(false);
    startOpening(async () => {
      let opened: EditablePhoto | null = null;
      try {
        const response = await fetch(currentSource);
        if (response.ok) opened = await openPhoto(await response.blob());
      } catch {
        opened = null;
      }
      if (opened) show(opened);
      else setReframeFailed(true);
    });
  }

  function onRotate() {
    if (!photo) return;
    startOpening(async () => {
      const rotated = await rotatePhoto(photo);
      if (rotated) {
        setPhoto(rotated);
        setCrop(centeredCrop(rotated));
      }
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const file = formData.get("photo");
    startPreparing(async () => {
      const prepared = photo ? await prepareUpload(photo, crop) : null;
      if (prepared) {
        formData.set("photo", prepared.blob, "foto.jpg");
        formData.set("crop", prepared.crop);
      } else if (file instanceof File && file.size > 0) {
        formData.set("photo", await reducePhoto(file), "foto.jpg");
      }
      action(formData);
    });
  }

  const busy = pending || preparing;
  const editing = photo !== null;

  const actions = (
    <>
      {note ? <p className={styles.note}>{note}</p> : null}
      <div className={styles.actions}>
        <Button
          type="submit"
          block="mobile"
          loading={busy}
          loadingLabel={preparing && !pending ? t.preparing : t.submitting}
          disabled={opening}
        >
          {t.submit}
        </Button>
        <ButtonLink href={secondary.href} variant="ghost" block="mobile">
          {secondary.label}
        </ButtonLink>
      </div>
    </>
  );

  return (
    <Stack gap="lg">
      {step ? (
        <Stepper
          current={4}
          label={editing ? step.framing : step.saved}
          currentIcon={editing ? "crop" : undefined}
        />
      ) : null}
      <form ref={formRef} action={action} onSubmit={onSubmit} noValidate>
        <Stack gap="md">
          <FormMessage state={state} />
          {currentSource && !editing ? (
            <div>
              <Button variant="secondary" onClick={onReframe} disabled={opening}>
                <Icon name="crop" />
                {t.reframe}
              </Button>
            </div>
          ) : null}
          {reframeFailed ? (
            <p className={styles.note} role="status">
              {t.reframeFailed}
            </p>
          ) : null}
          {/* Zona de subida: toda la tarjeta es la etiqueta del campo de archivo nativo. Con el editor abierto queda oculta y «Elegir otra» la usa. */}
          <div className={styles.drop} data-error={state.fieldError ? true : undefined} hidden={editing}>
            <input
              ref={inputRef}
              id={id}
              className={styles.file}
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              aria-invalid={state.fieldError ? true : undefined}
              aria-describedby={[hintId, state.fieldError ? errorId : null].filter(Boolean).join(" ")}
              onChange={(event) => onFileChange(event.currentTarget.files?.[0])}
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
          {opening && !editing ? (
            <p className={styles.note} role="status">
              {t.opening}
            </p>
          ) : null}
          {notEditable ? (
            <p className={styles.note} role="status">
              {t.notEditable}
            </p>
          ) : null}
          {photo ? (
            <PhotoCropper
              photo={photo}
              crop={crop}
              onCropChange={onCropChange}
              onRotate={onRotate}
              onReset={() => setCrop(centeredCrop(photo))}
              onChooseOther={() => inputRef.current?.click()}
              busy={busy || opening}
              footer={actions}
            />
          ) : (
            actions
          )}
        </Stack>
      </form>

      {remove && !editing ? (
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
