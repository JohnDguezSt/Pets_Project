"use client";

import { type ReactNode, useState, useTransition } from "react";
import { Alert, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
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
      <Sheet open={open} title={title} locked={pending} onClose={() => setOpen(false)}>
        <p className={styles.muted}>{text}</p>
        {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
        <div className={styles.sheetActions}>
          <Button variant={danger ? "danger" : "primary"} block loading={pending} loadingLabel={pendingLabel} onClick={onConfirm}>
            {confirm}
          </Button>
          <Button variant="secondary" block disabled={pending} onClick={() => setOpen(false)}>
            {getMessages().ui.cancel}
          </Button>
        </div>
      </Sheet>
      <ToastArea toast={toast} />
    </>
  );
}
