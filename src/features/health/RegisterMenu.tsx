"use client";

import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { useRegisterWindow } from "./RegisterWindow";

export type RegisterAnimal = {
  id: string;
  name: string;
  photoUrl: string | null;
};

/** Botón que abre «¿Qué quieres registrar?» en la pantalla de una mascota (dentro de `RegisterWindow`). */
export function RegisterMenu({ label }: { label: string }) {
  const openWindow = useRegisterWindow();
  return (
    <Button aria-haspopup="dialog" onClick={() => openWindow(null)}>
      <Icon name="plus" />
      {label}
    </Button>
  );
}
