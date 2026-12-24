"use client";

import { ToastArea } from "@/design-system/patterns";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { restoreAnimal } from "./actions";
import { useChange } from "./useChange";

/** «Volvió conmigo»: quien fue adoptado regresa a Mis mascotas con todo. */
export function RestoreButton({
  animalId,
  variant,
  size,
  block,
}: {
  animalId: string;
  variant?: "secondary";
  size?: "sm";
  block?: "mobile";
}) {
  const { change, pending, error } = useChange();
  return (
    <>
      <Button
        size={size}
        block={block}
        variant={variant}
        loading={pending}
        loadingLabel={getMessages().farewell.memory.restoring}
        onClick={() => change(() => restoreAnimal(animalId), `/mis-mascotas?volvio=${animalId}`)}
      >
        {variant ? <Icon name="undo" /> : null}
        {getMessages().farewell.past.cameBack}
      </Button>
      <ToastArea toast={error ? { id: 1, content: error } : null} />
    </>
  );
}
