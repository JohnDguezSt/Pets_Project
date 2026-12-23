"use client";

import { useOptimistic, useTransition } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Switch } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { setShowCelebrations } from "./actions";

/** Cambia al tocarlo; si no se pudo guardar, vuelve a como estaba y lo dice. */
export function CelebrationsSwitch({ show }: { show: boolean }) {
  const t = getMessages().account;
  const [shown, setShown] = useOptimistic(show);
  const [, run] = useTransition();
  const { toast, notify } = useToast();
  return (
    <>
      <Switch
        label={t.notices.celebrations}
        hint={t.notices.celebrationsHint}
        checked={shown}
        onCheckedChange={(next) =>
          run(async () => {
            setShown(next);
            const error = await setShowCelebrations(next).catch(() => t.unexpected);
            if (error) notify(error);
          })
        }
      />
      <ToastArea toast={toast} />
    </>
  );
}
