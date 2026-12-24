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
import { Icon, type IconName } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { takePendingPhoto } from "@/features/gallery/pending-photo";
import { getMessages } from "@/i18n";
import { type Crop, centeredCrop } from "./crop";
import { PhotoCropper, type PreviewShape } from "./PhotoCropper";
import type { PhotoFormState } from "./photo-actions";
import { readTakenOn } from "./photo-date";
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
  /** Último paso del alta: textos del indicador antes y durante el encuadre; `icons` y `text`, si sus pasos son otros. */
  step?: { saved: string; framing: string; icons?: readonly IconName[]; text?: string };
  /** Enlace (firmado) de la foto guardada, para volver a encuadrarla. */
  currentSource?: string;
  /** Abre de una vez el editor con la foto guardada. */
  startReframing?: boolean;
  /** Formas de la vista previa del editor. */
  previews?: readonly PreviewShape[];
};

const idle: PhotoFormState = { status: "idle" };

export function PhotoForm({ upload, remove, secondary, note, step, currentSource, startReframing = false, previews }: PhotoFormProps) {
  const t = getMessages().animalPhoto;
  const [state, action, pending] = useActionState(upload, idle);
  const [removeState, removeAction] = useActionState(remove ?? (async () => idle), idle);
  const [preparing, startPreparing] = useTransition();
  const [opening, startOpening] = useTransition();
  const [photo, setPhoto] = useState<EditablePhoto | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const [notEditable, setNotEditable] = useState(false);
  /** Se está reencuadrando la foto guardada (la nueva la reemplaza), no agregando otra. */
  const [reframing, setReframing] = useState(false);
  /** Día que traía la foto elegida; se lee antes de que el editor borre sus metadatos. */
  const takenOn = useRef<string | null>(null);
  const removeRef = useRef<HTMLDialogElement>(null);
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
    takenOn.current = null;
    if (!file) {
      setPhoto(null);
      setNotEditable(false);
      return;
    }
    startOpening(async () => {
      const [opened, day] = await Promise.all([openPhoto(file), readTakenOn(file)]);
      takenOn.current = day;
      setReframing(false);
      show(opened);
    });
  }

  // La foto que se eligió en el perfil entra por el mismo campo, como si se hubiera elegido aquí.
  useEffect(() => {
    const file = takePendingPhoto();
    const input = inputRef.current;
    if (!file || !input) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, []);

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
      if (opened) {
        setReframing(true);
        show(opened);
      } else setReframeFailed(true);
    });
  }

  // Solo al llegar; si no se puede abrir, quedan las opciones de siempre.
  useEffect(() => {
    if (!startReframing) return;
    const timeout = setTimeout(onReframe);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por visita.
  }, []);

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
    if (takenOn.current) formData.set("takenOn", takenOn.current);
    startPreparing(async () => {
      const prepared = photo ? await prepareUpload(photo, crop) : null;
      if (prepared) {
        formData.set("photo", prepared.blob, "foto.jpg");
        formData.set("crop", prepared.crop);
        if (reframing) formData.set("reframe", "1");
      } else if (file instanceof File && file.size > 0) {
        formData.set("photo", await reducePhoto(file), "foto.jpg");
      }
      action(formData);
    });
  }

  const busy = pending || preparing;
  const editing = photo !== null;
  /** Ya tiene foto: en vez de la zona de subida se ofrece una lista de acciones. */
  const hasPhoto = Boolean(currentSource);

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
          current={step.icons?.length ?? 5}
          icons={step.icons}
          text={step.text}
          label={editing ? step.framing : step.saved}
          currentIcon={editing ? "crop" : undefined}
        />
      ) : null}
      <form ref={formRef} action={action} onSubmit={onSubmit} noValidate>
        <Stack gap="md">
          <FormMessage state={state} />
          {/* Zona de subida: toda la tarjeta es la etiqueta del campo de archivo nativo. Con el editor abierto queda oculta y «Elegir otra» la usa. */}
          <div className={styles.drop} data-error={state.fieldError ? true : undefined} hidden={editing || hasPhoto}>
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
              previews={previews}
              footer={actions}
            />
          ) : hasPhoto && !notEditable ? null : (
            actions
          )}
        </Stack>
      </form>

      {hasPhoto && !editing ? (
        <section className={styles.choices} aria-labelledby={`${id}-actions`}>
          <h2 id={`${id}-actions`} className={styles.choicesTitle}>
            {t.actionsTitle}
          </h2>
          <ul role="list" className={styles.choiceList}>
            <li>
              <button type="button" className={styles.choice} onClick={onReframe} disabled={opening}>
                <span className={styles.choiceIcon} data-tone="violet">
                  <Icon name="crop" />
                </span>
                <span className={styles.choiceText}>
                  <span className={styles.choiceTitle}>{t.reframe}</span>
                  <span className={styles.choiceHint}>{opening ? t.opening : t.reframeHint}</span>
                </span>
                <Icon name="arrowRight" className={styles.choiceArrow} />
              </button>
            </li>
            <li>
              <button
                type="button"
                className={styles.choice}
                onClick={() => inputRef.current?.click()}
                disabled={opening}
              >
                <span className={styles.choiceIcon} data-tone="teal">
                  <Icon name="camera" />
                </span>
                <span className={styles.choiceText}>
                  <span className={styles.choiceTitle}>{t.chooseOther}</span>
                  <span className={styles.choiceHint}>{t.chooseOtherHint}</span>
                </span>
                <Icon name="arrowRight" className={styles.choiceArrow} />
              </button>
            </li>
            {remove ? (
              <li>
                <button
                  type="button"
                  className={styles.choice}
                  data-tone="danger"
                  aria-haspopup="dialog"
                  onClick={() => removeRef.current?.showModal()}
                >
                  <span className={styles.choiceIcon} data-tone="danger">
                    <Icon name="x" />
                  </span>
                  <span className={styles.choiceText}>
                    <span className={styles.choiceTitle}>{t.remove}</span>
                    <span className={styles.choiceHint}>{t.removeHint}</span>
                  </span>
                </button>
              </li>
            ) : null}
          </ul>
          {remove ? (
            <dialog
              ref={removeRef}
              className={styles.dialog}
              aria-labelledby={`${id}-remove-title`}
              aria-describedby={`${id}-remove-text`}
              onClick={(event) => {
                if (event.target === event.currentTarget) removeRef.current?.close();
              }}
            >
              <form action={removeAction} className={styles.dialogContent}>
                <h2 id={`${id}-remove-title`} className={styles.dialogTitle}>
                  {t.removeTitle}
                </h2>
                <p id={`${id}-remove-text`} className={styles.note}>
                  {t.removeText}
                </p>
                <FormMessage state={removeState} />
                <SubmitButton variant="danger" block pendingLabel={t.removing}>
                  {t.removeConfirm}
                </SubmitButton>
                <Button variant="ghost" block onClick={() => removeRef.current?.close()}>
                  {getMessages().ui.cancel}
                </Button>
              </form>
            </dialog>
          ) : null}
          {reframeFailed ? (
            <p className={styles.note} role="status">
              {t.reframeFailed}
            </p>
          ) : null}
          <p className={styles.choicesNote}>{t.actionsNote}</p>
        </section>
      ) : null}
    </Stack>
  );
}
