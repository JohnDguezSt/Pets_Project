"use client";

import Link from "next/link";
import { useEffect, useTransition } from "react";
import { FormButton } from "@/features/forms/FormShell";
import { Hero, heroActions, OutsidePage, outsideNote } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";

/** Algo falló al mostrar una pantalla: se puede intentar de nuevo ahí mismo. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = getMessages().lost;
  const [busy, run] = useTransition();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <OutsidePage kind="notice">
      <Hero art={["cat", "zap"]} title={t.failedTitle} text={t.failedText}>
        <div className={heroActions}>
          <FormButton look="solid" busy={busy} onClick={() => run(retry)}>
            {t.retry}
          </FormButton>
        </div>
        <p className={outsideNote}>
          <Link href="/">{t.home}</Link>
        </p>
      </Hero>
    </OutsidePage>
  );
}
