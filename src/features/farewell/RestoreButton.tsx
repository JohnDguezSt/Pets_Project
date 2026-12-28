"use client";

import { ToastArea } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { restoreAnimal } from "./actions";
import { useChange } from "./useChange";

/** «Volvió conmigo»: quien fue adoptado regresa a Mis mascotas con todo. */
export function RestoreButton({
  animalId,
  name,
  variant,
  size,
  className,
}: {
  animalId: string;
  name: string;
  variant?: "ghost" | "neutral";
  size?: "sm";
  className?: string;
}) {
  const t = getMessages().farewell;
  const { change, pending, error } = useChange();
  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        aria-label={pending ? undefined : `${t.past.cameBack}: ${name}`}
        loading={pending}
        loadingLabel={t.memory.restoring}
        onClick={() => change(() => restoreAnimal(animalId), `/mis-mascotas?volvio=${animalId}`)}
      >
        {t.past.cameBack}
      </Button>
      <ToastArea toast={error ? { id: 1, content: error } : null} />
    </>
  );
}
