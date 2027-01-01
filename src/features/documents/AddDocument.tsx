"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { FormButton } from "@/features/forms/FormShell";
import { useRegisterWindow } from "@/features/health/RegisterWindow";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { leavePendingFiles } from "./pending-files";
import { SourceOptions } from "./SourceOptions";

/** Botón que pregunta de dónde sale el documento y pasa las hojas al formulario. */
export function AddDocument({
  animalId,
  label,
  icon,
  query,
  variant,
  size,
  className,
  onPanel = false,
  children,
}: {
  animalId: string;
  label?: string;
  icon?: IconName;
  /** Lo que el formulario ya trae elegido: «tipo=cartilla», «registro=…» o «tratamiento=…». */
  query?: string;
  variant?: "primary" | "secondary" | "neutral";
  size?: "sm";
  className?: string;
  /** El botón principal del panel de color. */
  onPanel?: boolean;
  /** Contenido propio, con el aspecto de `className`, en lugar del botón de siempre. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const openWindow = useRegisterWindow();
  const start = () => {
    if (!openWindow("document", query === "tipo=cartilla" ? "vaccination_card" : "prescription")) setOpen(true);
  };
  return (
    <>
      {children ? (
        <button type="button" className={className} aria-haspopup="dialog" onClick={start}>
          {children}
        </button>
      ) : onPanel ? (
        <FormButton look="solid" aria-haspopup="dialog" onClick={start}>
          {icon ? <Icon name={icon} /> : null}
          {label}
        </FormButton>
      ) : (
        <Button variant={variant} size={size} className={className} aria-haspopup="dialog" onClick={start}>
          {icon ? <Icon name={icon} /> : null}
          {label}
        </Button>
      )}
      <PetSheet open={open} petId={animalId} art="document" title={getMessages().documents.add} onClose={() => setOpen(false)}>
        <SourceOptions
          onFiles={(files) => {
            leavePendingFiles(files);
            setOpen(false);
            router.push(`/mis-mascotas/${animalId}/documentos/nuevo${query ? `?${query}` : ""}`);
          }}
        />
      </PetSheet>
    </>
  );
}
