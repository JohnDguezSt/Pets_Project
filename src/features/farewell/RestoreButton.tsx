"use client";

import { ToastArea } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { restoreAnimal } from "./actions";
import { useChange } from "./useChange";

/** «Volver a activar», en el perfil de una mascota archivada. */
export function RestoreButton({ animalId }: { animalId: string }) {
  const { change, pending, error } = useChange();
  return (
    <>
      <Button
        size="sm"
        loading={pending}
        loadingLabel={getMessages().farewell.memory.restoring}
        onClick={() => change(() => restoreAnimal(animalId), `/mis-mascotas?volvio=${animalId}`)}
      >
        {getMessages().farewell.past.restore}
      </Button>
      <ToastArea toast={error ? { id: 1, content: error } : null} />
    </>
  );
}
