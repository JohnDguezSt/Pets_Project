"use client";

import { type ReactNode, useRef } from "react";
import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { savePhoto } from "@/features/animals/photo-actions";
import { appendPhoto, useFormPhoto } from "@/features/animals/useFormPhoto";
import { getMessages } from "@/i18n";
import { useGallery } from "./gallery-context";
import styles from "./Gallery.module.css";

type AddPhotoProps = {
  animalId: string;
  /** Festejo al que pertenece («birthday-2»); sin él, queda solo en «Todas». */
  milestone?: string;
  /** `icon`: solo la cámara, junto a la foto, en celular y tableta. `name`: con texto, junto a sus datos en escritorio. `tab`: arriba en la pestaña. `tile`: cuadro de un festejo. `sheet`: al elegir la foto de un festejo. `strip`: primer cuadro de una tira de fotos. */
  look: "icon" | "name" | "tab" | "tile" | "sheet" | "strip";
  /** Nombre completo cuando el texto visible no basta. */
  label?: string;
  className?: string;
  children?: ReactNode;
};

/** Abre directo la cámara o las fotos del dispositivo: una se encuadra en su ventana; varias se revisan juntas (AddMany). */
export function AddPhoto({ animalId, milestone, look, label, className, children }: AddPhotoProps) {
  const { name, addMany, showAdded, notify } = useGallery();
  const input = useRef<HTMLInputElement>(null);
  const open = () => input.current?.click();
  const t = getMessages().gallery;
  const picker = useFormPhoto({
    name,
    onPhoto: async (photo) => {
      const formData = new FormData();
      appendPhoto(formData, photo);
      const result = await savePhoto(animalId, { milestone }, formData);
      URL.revokeObjectURL(photo.url);
      if (!result.ok) return result.message;
      showAdded([result.photoId]);
      notify(t.saved);
      return null;
    },
  });
  const content = children ?? (
    <>
      <Icon name="camera" />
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
          picker.open(file);
        }}
      />
      {picker.element}
      {picker.failed ? <Alert tone="danger" announce="polite" title={getMessages().animalForm.page.photoUnreadable} /> : null}
      {look === "icon" ? (
        <button type="button" className={className} aria-label={t.addPhoto} onClick={open}>
          <Icon name="camera" />
        </button>
      ) : look === "name" ? (
        <Button variant="neutral" onClick={open}>
          {content}
        </Button>
      ) : look === "strip" ? (
        <button type="button" className={styles.addStrip} aria-label={t.addPhoto} onClick={open}>
          <span>
            <Icon name="imageUp" />
          </span>
          {t.addShort}
        </button>
      ) : look === "tile" ? (
        <button type="button" className={styles.add} aria-label={label} onClick={open}>
          {content}
        </button>
      ) : (
        <Button
          variant={look === "tab" ? "neutral" : undefined}
          size={look === "tab" ? "sm" : undefined}
          block={look === "sheet"}
          className={className}
          onClick={open}
        >
          {content}
        </Button>
      )}
    </>
  );
}
