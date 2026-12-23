"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import { restoreAnimal } from "./actions";
import styles from "./Farewell.module.css";
import { SheetOption } from "./SheetOption";
import { useChange } from "./useChange";

/** «Opciones» de su recuerdo: corregir la fecha y las palabras, o deshacer la despedida. */
export function MemoryOptions({ animalId }: { animalId: string }) {
  const t = getMessages().farewell.memory;
  const [open, setOpen] = useState(false);
  const { change, pending, error, clearError } = useChange();
  return (
    <>
      <button
        type="button"
        className={styles.round}
        aria-label={t.options}
        aria-haspopup="dialog"
        onClick={() => {
          clearError();
          setOpen(true);
        }}
      >
        <Icon name="ellipsis" />
      </button>
      <Sheet open={open} title={t.options} locked={pending} onClose={() => setOpen(false)}>
        <div className={styles.stack}>
          <SheetOption href={`/mis-mascotas/${animalId}/despedir`} icon="pencil" tone="violet" label={t.edit} />
          <SheetOption
            icon="undo"
            tone="teal"
            label={pending ? t.restoring : t.mistake}
            hint={t.mistakeHint}
            disabled={pending}
            onClick={() => change(() => restoreAnimal(animalId), `/mis-mascotas?volvio=${animalId}`)}
          />
          {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
        </div>
      </Sheet>
    </>
  );
}
