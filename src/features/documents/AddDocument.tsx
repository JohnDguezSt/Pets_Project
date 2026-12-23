"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { leavePendingFiles } from "./pending-files";
import { Sheet } from "./Sheet";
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
}: {
  animalId: string;
  label: string;
  icon?: IconName;
  /** Lo que el formulario ya trae elegido: «tipo=cartilla», «registro=…» o «tratamiento=…». */
  query?: string;
  variant?: "primary" | "secondary";
  size?: "sm";
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {icon ? <Icon name={icon} /> : null}
        {label}
      </Button>
      <Sheet open={open} title={getMessages().documents.add} onClose={() => setOpen(false)}>
        <SourceOptions
          onFiles={(files) => {
            leavePendingFiles(files);
            setOpen(false);
            router.push(`/mis-mascotas/${animalId}/documentos/nuevo${query ? `?${query}` : ""}`);
          }}
        />
      </Sheet>
    </>
  );
}
