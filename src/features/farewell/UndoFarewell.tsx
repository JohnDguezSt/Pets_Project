"use client";

import { useState } from "react";
import { Alert, Block } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { footLink } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import { restoreAnimal } from "./actions";
import { Points } from "./Points";
import { useChange } from "./useChange";

/** «¿Fue un error?»: deshace la despedida y vuelve a Mis mascotas. */
export function UndoFarewell({ animalId }: { animalId: string }) {
  const t = getMessages().farewell.memory;
  const [open, setOpen] = useState(false);
  const { change, pending, error, clearError } = useChange();
  return (
    <>
      <button
        type="button"
        className={footLink}
        aria-haspopup="dialog"
        onClick={() => {
          clearError();
          setOpen(true);
        }}
      >
        {t.mistake}
      </button>
      <Sheet open={open} title={t.mistakeTitle} icon="undo" locked={pending} onClose={() => setOpen(false)}>
        <Block tone="tint">
          <Points items={t.mistakePoints} icons={["pawPrint", "pill", "archive"]} />
          {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
        </Block>
        <SheetFoot>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            {getMessages().ui.cancel}
          </Button>
          <Button
            loading={pending}
            loadingLabel={t.restoring}
            onClick={() => change(() => restoreAnimal(animalId), `/mis-mascotas?volvio=${animalId}`)}
          >
            {t.mistakeConfirm}
          </Button>
        </SheetFoot>
      </Sheet>
    </>
  );
}
