"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { footLink } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import { restoreAnimal } from "./actions";
import { Points } from "./Points";
import { useChange } from "./useChange";

/**
 * Regresa a Mis mascotas, tras confirmarlo: «¿Fue un error?», que deshace la
 * despedida, o «Volvió conmigo», si fue adoptada (`adopted`, con su nombre).
 */
export function ReturnPet({ animalId, adopted }: { animalId: string; adopted?: string }) {
  const t = getMessages().farewell.memory;
  const past = getMessages().farewell.past;
  const [open, setOpen] = useState(false);
  const { change, pending, error, clearError } = useChange();
  const ask = () => {
    clearError();
    setOpen(true);
  };
  return (
    <>
      {adopted ? (
        <Button variant="neutral" aria-haspopup="dialog" onClick={ask}>
          <Icon name="undo" />
          {past.cameBack}
        </Button>
      ) : (
        <button type="button" className={footLink} aria-haspopup="dialog" onClick={ask}>
          {t.mistake}
        </button>
      )}
      <Sheet open={open} title={adopted ? past.cameBackTitle(adopted) : t.mistakeTitle} icon="undo" locked={pending} onClose={() => setOpen(false)}>
        <Points items={adopted ? past.cameBackPoints : t.mistakePoints} icons={adopted ? ["pawPrint", "archive"] : ["pawPrint", "pill", "archive"]} />
        {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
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
