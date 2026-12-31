"use client";

import { type ReactNode, useState, useTransition } from "react";
import { Alert, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { SheetFoot } from "@/features/documents/Sheet";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { ActionError } from "./form-state";

/** Botón que primero explica qué va a pasar y pide confirmar en una ventana. */
export function ConfirmAction({
  trigger,
  title,
  text,
  confirm,
  pendingLabel,
  done,
  danger = false,
  action,
}: {
  trigger: (open: () => void) => ReactNode;
  title: string;
  text: string;
  confirm: string;
  pendingLabel: string;
  /** Aviso al terminar bien. */
  done?: string;
  danger?: boolean;
  action: () => Promise<ActionError>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ActionError>(null);
  const [pending, run] = useTransition();
  const { toast, notify } = useToast();

  function onConfirm() {
    run(async () => {
      const problem = await action().catch(() => getMessages().account.unexpected);
      setError(problem);
      if (problem) return;
      setOpen(false);
      if (done) notify(done);
    });
  }

  return (
    <>
      {trigger(() => {
        setError(null);
        setOpen(true);
      })}
      <PetSheet open={open} title={title} locked={pending} onClose={() => setOpen(false)}>
        <p>{text}</p>
        {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
        <SheetFoot>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            {getMessages().ui.cancel}
          </Button>
          <Button variant={danger ? "danger" : "primary"} loading={pending} loadingLabel={pendingLabel} onClick={onConfirm}>
            {confirm}
          </Button>
        </SheetFoot>
      </PetSheet>
      <ToastArea toast={toast} />
    </>
  );
}
