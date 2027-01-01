"use client";

import { useActionState, useId, useRef, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { Button, Input, RadioGroup } from "@/design-system/primitives";
import { OptionalLabel } from "@/features/animals/KindFields";
import { SheetFoot } from "@/features/documents/Sheet";
import { Points } from "@/features/farewell/Points";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import phrase from "@/features/forms/Phrase.module.css";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { VoidFormState } from "./actions";
import type { HealthRecord } from "@/server/health";

const reasons = ["mistake", "wrong_animal", "other"] as const;
const visitReasons = ["mistake", "wrong_animal", "repeated", "other"] as const;

export type VoidAction = (state: VoidFormState, formData: FormData) => Promise<VoidFormState>;

/** «¿Anular esta vacuna?»: pide el motivo. Nada se borra: el registro queda en el Historial como anulado. */
export function VoidDialog({ kind, petId, action: submit, open, onClose }: { kind: HealthRecord["kind"]; petId: string; action: VoidAction; open: boolean; onClose: () => void }) {
  const t = getMessages().health;
  const visit = kind === "visit" ? getMessages().consults : null;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(submit, { status: "idle", attempt: 0 });
  const [reason, setReason] = useState<string>("");
  useFocusResult(formRef, state);
  return (
    <PetSheet open={open} petId={petId} title={t.voidDialog.title[kind]} onClose={onClose}>
      <form ref={formRef} id={id} action={action} noValidate className={phrase.form}>
          <Points items={visit?.voidPoints ?? t.voidDialog.points} icons={visit ? ["archive", "pill"] : ["eyeOff", "archive"]} />
          <FormMessage state={state} />
          <RadioGroup
            key={state.attempt}
            id={`${id}reason`}
            name="reason"
            legend={t.voidDialog.why}
            appearance="chips"
            required
            defaultValue={reason || undefined}
            onValueChange={setReason}
            error={state.fieldErrors?.reason}
            options={(visit ? visitReasons : reasons).map((value) => ({
              value,
              label: value === "repeated" ? getMessages().consults.repeated : t.voidReasons[value],
            }))}
          />
          {reason === "other" ? (
            <div className="enter">
              <FormField id={`${id}note`} label={<OptionalLabel>{t.voidDialog.note}</OptionalLabel>} error={state.fieldErrors?.note}>
                {(control) => <Input {...control} name="void_note" maxLength={200} autoComplete="off" />}
              </FormField>
            </div>
          ) : null}
        <SheetFoot>
          <Button variant="ghost" data-leaves="" onClick={onClose}>
            {t.voidDialog.cancel}
          </Button>
          <SubmitButton form={id} variant="danger" pendingLabel={t.saving}>
            {t.voidDialog.confirm}
          </SubmitButton>
        </SheetFoot>
      </form>
    </PetSheet>
  );
}
