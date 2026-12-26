"use client";

import { type ReactNode, useState, useTransition } from "react";
import { Alert, Block, ToastArea, useToast } from "@/design-system/patterns";
import type { IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import type { ActionError } from "./form-state";

/** Botón que primero explica qué va a pasar y pide confirmar en una ventana. */
export function ConfirmAction({
  trigger,
  title,
  icon,
  text,
  confirm,
  pendingLabel,
  done,
  danger = false,
  action,
}: {
  trigger: (open: () => void) => ReactNode;
  title: string;
  icon: IconName;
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
      <Sheet open={open} title={title} icon={icon} locked={pending} onClose={() => setOpen(false)}>
        <Block tone="tint">
          <p>{text}</p>
          {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
        </Block>
        <SheetFoot>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            {getMessages().ui.cancel}
          </Button>
          <Button variant={danger ? "danger" : "primary"} loading={pending} loadingLabel={pendingLabel} onClick={onConfirm}>
            {confirm}
          </Button>
        </SheetFoot>
      </Sheet>
      <ToastArea toast={toast} />
    </>
  );
}
