"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/design-system/primitives";

/** Botón de envío que muestra el estado de carga mientras la acción corre. */
export function SubmitButton({
  children,
  pendingLabel,
  variant,
}: {
  children: string;
  pendingLabel: string;
  variant?: "primary" | "secondary";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} loading={pending} loadingLabel={pendingLabel}>
      {children}
    </Button>
  );
}
