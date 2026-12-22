"use client";

import { useActionState, useId, useRef } from "react";
import { Icon } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { FinishState } from "./actions";
import styles from "./TreatmentActions.module.css";

/**
 * Acciones de un tratamiento activo (maqueta, sección 16): añadir al
 * calendario (hoja con aviso), cambiar horario (terminar + nuevo, D3) y
 * terminar antes (ventana de confirmación).
 */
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
  finish: (state: FinishState, formData: FormData) => Promise<FinishState>;
}) {
  const t = getMessages().treatments;
  const uid = useId();
  const calendarRef = useRef<HTMLDialogElement>(null);
  const finishRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(finish, { status: "idle", attempt: 0 });
  useFocusResult(formRef, state);
  const closeOnBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  };

  return (
    <div className={styles.actions}>
      <Button variant="secondary" block aria-haspopup="dialog" onClick={() => calendarRef.current?.showModal()}>
        <Icon name="calendar" />
        {t.detail.addToCalendar}
      </Button>
      <ButtonLink href={changeHref} variant="ghost" block>
        {t.detail.changeSchedule}
      </ButtonLink>
      <Button variant="ghost" block aria-haspopup="dialog" onClick={() => finishRef.current?.showModal()}>
        {t.detail.finish}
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
              <ButtonLink href={calendarHref} block download prefetch={false} onClick={() => calendarRef.current?.close()}>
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
    </div>
  );
}
