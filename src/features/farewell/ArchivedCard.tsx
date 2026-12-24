"use client";

import { type ReactNode, useState } from "react";
import { Alert } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import { restoreAnimal } from "./actions";
import styles from "./Farewell.module.css";
import type { Them } from "./them";
import { useChange } from "./useChange";

/** Mascota archivada: al tocarla se puede ver su historial o traerla de vuelta. */
export function ArchivedCard({ animalId, name, them, children }: { animalId: string; name: string; them: Them; children: ReactNode }) {
  const t = getMessages().farewell.past;
  const [open, setOpen] = useState(false);
  const { change, pending, error, clearError } = useChange();
  return (
    <>
      <button
        type="button"
        className={styles.past}
        aria-haspopup="dialog"
        onClick={() => {
          clearError();
          setOpen(true);
        }}
      >
        {children}
      </button>
      <Sheet open={open} title={t.sheetTitle(name)} locked={pending} onClose={() => setOpen(false)}>
        <p className={styles.muted}>{t.sheetText(them)}</p>
        {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
        <div className={styles.stack}>
          <Button
            block
            loading={pending}
            loadingLabel={getMessages().farewell.memory.restoring}
            onClick={() => change(() => restoreAnimal(animalId), `/mis-mascotas?volvio=${animalId}`)}
          >
            {t.restore}
          </Button>
          <ButtonLink href={`/mis-mascotas/${animalId}`} variant="secondary" block>
            {t.seeHistory}
          </ButtonLink>
          <Button variant="ghost" block disabled={pending} onClick={() => setOpen(false)}>
            {getMessages().ui.cancel}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
