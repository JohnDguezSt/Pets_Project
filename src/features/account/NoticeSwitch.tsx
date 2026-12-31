"use client";

import { type ReactNode, useOptimistic, useTransition } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Switch } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./Notices.module.css";
import type { ActionError } from "./form-state";

/** Preferencia de Avisos: cambia al tocarla; si no se pudo guardar, vuelve a como estaba y lo dice. */
export function NoticeSwitch({
  label,
  hint,
  checked,
  save,
  preview,
}: {
  label: string;
  hint: string;
  checked: boolean;
  save: (show: boolean) => Promise<ActionError>;
  /** Cómo se ve lo que enciende; se pliega al apagarlo. */
  preview?: ReactNode;
}) {
  const [shown, setShown] = useOptimistic(checked);
  const [saving, run] = useTransition();
  const { toast, notify } = useToast();
  return (
    <div>
      <Switch
        label={label}
        hint={hint}
        checked={shown}
        busy={saving}
        onCheckedChange={(next) =>
          run(async () => {
            setShown(next);
            const error = await save(next).catch(() => getMessages().account.unexpected);
            if (error) notify(error);
          })
        }
      />
      {preview ? (
        <div className={styles.fold} data-open={shown || undefined}>
          <div>{preview}</div>
        </div>
      ) : null}
      <ToastArea toast={toast} />
    </div>
  );
}
