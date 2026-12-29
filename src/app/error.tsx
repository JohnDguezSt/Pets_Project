"use client";

import Link from "next/link";
import { useEffect, useTransition } from "react";
import { FormButton } from "@/features/forms/FormShell";
import { outsideActions, OutsideFrame, OutsidePage, outsideNote } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";

/** Algo falló al mostrar una pantalla: se puede intentar de nuevo ahí mismo. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = getMessages().lost;
  const [busy, run] = useTransition();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <OutsideFrame>
      <OutsidePage kind="notice" title={t.failedTitle} text={t.failedText}>
          <div className={outsideActions}>
            <FormButton look="main" busy={busy} onClick={() => run(retry)}>
              {t.retry}
            </FormButton>
          </div>
          <p className={outsideNote}>
            <Link href="/">{t.home}</Link>
          </p>
      </OutsidePage>
    </OutsideFrame>
  );
}
