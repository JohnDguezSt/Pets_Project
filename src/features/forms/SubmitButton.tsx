"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/design-system/primitives";

/** Botón de envío que muestra el estado de carga mientras la acción corre. */
export function SubmitButton({
  children,
  pendingLabel,
  variant,
  block = false,
  name,
  form,
}: {
  children: string;
  pendingLabel: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  /** Ocupa todo el ancho (formularios de cuenta y pasos en móvil); "mobile": solo en móvil. */
  block?: boolean | "mobile";
  /** Llega en el envío solo si se usó este botón (formularios con dos). */
  name?: string;
  /** `id` de su formulario, si el botón se dibuja fuera de él (pie de una ventana). */
  form?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" form={form} name={name} value={name ? "1" : undefined} variant={variant} block={block} loading={pending} loadingLabel={pendingLabel}>
      {children}
    </Button>
  );
}
