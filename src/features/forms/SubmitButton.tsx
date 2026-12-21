"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/design-system/primitives";

/** Botón de envío que muestra el estado de carga mientras la acción corre. */
export function SubmitButton({
  children,
  pendingLabel,
  variant,
  block = false,
}: {
  children: string;
  pendingLabel: string;
  variant?: "primary" | "secondary" | "danger";
  /** Ocupa todo el ancho (formularios de cuenta y pasos en móvil); "mobile": solo en móvil. */
  block?: boolean | "mobile";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} block={block} loading={pending} loadingLabel={pendingLabel}>
      {children}
    </Button>
  );
}
