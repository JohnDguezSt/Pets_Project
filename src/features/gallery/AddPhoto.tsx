"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useRef } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { useGallery } from "./gallery-context";
import { leavePendingPhoto } from "./pending-photo";
import styles from "./Gallery.module.css";

type AddPhotoProps = {
  animalId: string;
  /** Festejo al que pertenece («birthday-2»); sin él, queda solo en «Todas». */
  milestone?: string;
  /** `icon`: sobre la foto, en el teléfono. `name`: en la tarjeta de la mascota, en escritorio. `tab`: arriba en la pestaña. `tile`: cuadro de un festejo. `sheet`: al elegir la foto de un festejo. `memory`: en el perfil de recuerdo. */
  look: "icon" | "name" | "tab" | "tile" | "sheet" | "memory";
  /** Nombre completo cuando el texto visible no basta. */
  label?: string;
  className?: string;
  children?: ReactNode;
};

/** Abre directo la cámara o las fotos del dispositivo: una va al editor; varias se revisan juntas (AddMany). */
export function AddPhoto({ animalId, milestone, look, label, className, children }: AddPhotoProps) {
  const router = useRouter();
  const { addMany } = useGallery();
  const input = useRef<HTMLInputElement>(null);
  const open = () => input.current?.click();
  const t = getMessages().gallery;
  const badge = (
    <span className={styles.addIcon}>
      <Icon name="camera" />
      <span className={styles.addBadge}>
        <Icon name="plus" size="sm" />
      </span>
    </span>
  );
  const content = children ?? (
    <>
      <Icon name={look === "memory" ? "images" : "camera"} />
      {t.addPhoto}
    </>
  );
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        data-testid={`add-photo-${look === "sheet" ? look : (milestone ?? look)}`}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          const [file] = files;
          // Permite elegir otra vez la misma foto.
          event.currentTarget.value = "";
          if (!file) return;
          if (files.length > 1) {
            addMany(files, milestone ?? null);
            return;
          }
          leavePendingPhoto(file);
          router.push(`/mis-mascotas/${animalId}/foto?${milestone ? `festejo=${milestone}` : "nueva=1"}`);
        }}
      />
      {look === "icon" ? (
        <button type="button" className={className} aria-label={t.addPhoto} onClick={open}>
          {badge}
        </button>
      ) : look === "tile" ? (
        <button type="button" className={styles.add} aria-label={label} onClick={open}>
          {content}
        </button>
      ) : (
        <Button
          variant={look === "memory" || look === "name" ? "secondary" : undefined}
          size={look === "name" ? "sm" : undefined}
          block={look === "memory" ? "mobile" : look === "sheet"}
          className={className}
          onClick={open}
        >
          {content}
        </Button>
      )}
    </>
  );
}
