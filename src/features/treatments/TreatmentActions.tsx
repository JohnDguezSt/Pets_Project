"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { SheetFoot } from "@/features/documents/Sheet";
import { Points } from "@/features/farewell/Points";
import { FormMessage } from "@/features/forms/FormMessage";
import { FormButton } from "@/features/forms/FormShell";
import { SubmitButton } from "@/features/forms/SubmitButton";
import phrase from "@/features/forms/Phrase.module.css";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { FinishState } from "./actions";

/** Añadir al calendario: ventana con lo que hay que saber y la descarga del archivo. */
export function CalendarButton({ petId, href, medication, remaining }: { petId: string; href: string; medication: string; remaining: number }) {
  const t = getMessages().treatments;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="calendar" />
        {t.detail.addToCalendar}
      </Button>
      <PetSheet open={open} petId={petId} art="treatment" title={t.calendar.title} kicker={medication} onClose={() => setOpen(false)}>
          {remaining > 0 ? (
            <>
              <p>{t.calendar.text(remaining)}</p>
              <Points items={[t.calendar.warning, t.calendar.info]} icons={["warning", "info"]} />
            </>
          ) : (
            <p>{t.calendar.none}</p>
          )}
        <SheetFoot>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t.calendar.later}
          </Button>
          {remaining > 0 ? (
            <ButtonLink href={href} download prefetch={false}>
              <Icon name="download" />
              {t.calendar.download}
            </ButtonLink>
          ) : null}
        </SheetFoot>
      </PetSheet>
    </>
  );
}

/** Terminar antes, con confirmación. Va en el panel del tratamiento. */
export function FinishButton({
  petId,
  medication,
  finish,
}: {
  petId: string;
  medication: string;
  finish: (state: FinishState, formData: FormData) => Promise<FinishState>;
}) {
  const t = getMessages().treatments;
  const id = useId();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(finish, { status: "idle", attempt: 0 });
  useFocusResult(formRef, state);
  return (
    <>
      <FormButton look="outline" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t.detail.finish}
      </FormButton>
      <PetSheet open={open} petId={petId} art="treatment" title={t.finishDialog.title} kicker={medication} onClose={() => setOpen(false)}>
        <form ref={formRef} id={id} action={action} className={phrase.form}>
            <Points items={t.finishDialog.points} icons={["bell", "archive", "calendar"]} />
            <p>{t.finishDialog.note}</p>
            <FormMessage state={state} />
          <SheetFoot>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t.finishDialog.cancel}
            </Button>
            <SubmitButton form={id} variant="danger" pendingLabel={t.finishing}>
              {t.finishDialog.confirm}
            </SubmitButton>
          </SheetFoot>
        </form>
      </PetSheet>
    </>
  );
}
