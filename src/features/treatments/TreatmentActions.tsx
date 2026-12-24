"use client";

import { type MouseEvent, useActionState, useId, useRef } from "react";
import { Icon } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { FinishState } from "./actions";
import styles from "./TreatmentActions.module.css";

const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
  if (event.target === event.currentTarget) event.currentTarget.close();
};

type Finish = (state: FinishState, formData: FormData) => Promise<FinishState>;

/** Acciones de un tratamiento activo en el teléfono (maqueta, sección 16). */
export function TreatmentActions({
  calendarHref,
  changeHref,
  remaining,
  finish,
}: {
  calendarHref: string;
  changeHref: string;
  /** Tomas pendientes por delante (las que lleva el archivo). */
  remaining: number;
  finish: Finish;
}) {
  const t = getMessages().treatments;
  return (
    <div className={styles.actions}>
      <CalendarButton href={calendarHref} remaining={remaining} block />
      <ButtonLink href={changeHref} variant="ghost" block>
        {t.detail.changeSchedule}
      </ButtonLink>
      <FinishButton finish={finish} />
    </div>
  );
}

/** Añadir al calendario: hoja con aviso y descarga del archivo. */
export function CalendarButton({ href, remaining, block = false }: { href: string; remaining: number; block?: boolean }) {
  const t = getMessages().treatments;
  const uid = useId();
  const calendarRef = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant="secondary" block={block} aria-haspopup="dialog" onClick={() => calendarRef.current?.showModal()}>
        <Icon name="calendar" />
        {t.detail.addToCalendar}
      </Button>
      <dialog ref={calendarRef} className={styles.sheet} aria-labelledby={`${uid}cal-title`} onClick={closeOnBackdrop}>
        <div className={styles.content}>
          <span className={styles.grab} aria-hidden="true" />
          <h2 id={`${uid}cal-title`} className={styles.title}>
            {t.calendar.title}
          </h2>
          {remaining > 0 ? (
            <>
              <p className={styles.text}>{t.calendar.text(remaining)}</p>
              <p className={styles.warning}>
                <Icon name="warning" size="sm" />
                {t.calendar.warning}
              </p>
              <p className={styles.info}>
                <Icon name="info" size="sm" />
                {t.calendar.info}
              </p>
              <ButtonLink href={href} block download prefetch={false} onClick={() => calendarRef.current?.close()}>
                <Icon name="calendar" />
                {t.calendar.download}
              </ButtonLink>
            </>
          ) : (
            <p className={styles.text}>{t.calendar.none}</p>
          )}
          <Button variant="ghost" block onClick={() => calendarRef.current?.close()}>
            {t.calendar.later}
          </Button>
        </div>
      </dialog>
    </>
  );
}

/** Terminar antes, con confirmación. `inBar`: botón corto con borde rojo, en la barra de escritorio. */
export function FinishButton({ finish, inBar = false }: { finish: Finish; inBar?: boolean }) {
  const t = getMessages().treatments;
  const uid = useId();
  const finishRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(finish, { status: "idle", attempt: 0 });
  useFocusResult(formRef, state);
  return (
    <>
      <Button
        variant={inBar ? "secondary" : "ghost"}
        block={!inBar}
        className={inBar ? styles.finish : undefined}
        aria-label={inBar ? t.detail.finish : undefined}
        aria-haspopup="dialog"
        onClick={() => finishRef.current?.showModal()}
      >
        {inBar ? t.detail.board.finish : t.detail.finish}
      </Button>
      <dialog
        ref={finishRef}
        className={styles.dialog}
        aria-labelledby={`${uid}fin-title`}
        aria-describedby={`${uid}fin-text`}
        onClick={closeOnBackdrop}
      >
        <form ref={formRef} action={action} className={styles.content}>
          <h2 id={`${uid}fin-title`} className={styles.title}>
            {t.finishDialog.title}
          </h2>
          <p id={`${uid}fin-text`} className={styles.text}>
            {t.finishDialog.text}
          </p>
          <FormMessage state={state} />
          <SubmitButton variant="danger" block pendingLabel={t.finishing}>
            {t.finishDialog.confirm}
          </SubmitButton>
          <Button variant="ghost" block onClick={() => finishRef.current?.close()}>
            {t.finishDialog.cancel}
          </Button>
        </form>
      </dialog>
    </>
  );
}
