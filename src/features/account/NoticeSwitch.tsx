"use client";

import { useOptimistic, useTransition } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Switch } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import type { ActionError } from "./form-state";

/** Preferencia de Avisos: cambia al tocarla; si no se pudo guardar, vuelve a como estaba y lo dice. */
export function NoticeSwitch({
  label,
  hint,
  checked,
  save,
}: {
  label: string;
  hint: string;
  checked: boolean;
  save: (show: boolean) => Promise<ActionError>;
}) {
  const [shown, setShown] = useOptimistic(checked);
  const [saving, run] = useTransition();
  const { toast, notify } = useToast();
  return (
    <>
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
      <ToastArea toast={toast} />
    </>
  );
}
