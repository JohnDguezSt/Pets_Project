"use client";

import { type ReactNode, useRef, useState, useTransition } from "react";
import { type PhotoDraft, PhotoWindow } from "./PhotoWindow";
import type { PreviewShape } from "./PhotoCropper";
import { readTakenOn } from "./photo-date";
import { type EditablePhoto, openPhoto } from "./reduce-photo";

/** Foto elegida en la página; se envía con el formulario. */
export type FormPhoto = PhotoDraft & { takenOn: string | null; reframe: boolean };

/** Formularios de escritorio: todo en una página. Igual que en AnimalForm.module.css. */
export const isWide = () => window.matchMedia("(width >= 64rem)").matches;

/** Marca el envío como página única y le agrega la foto, si hay. Lo lee saveFormPhoto(). */
export function appendPage(formData: FormData, photo: FormPhoto | null) {
  formData.set("one_page", "1");
  if (!photo) return;
  formData.set("photo", photo.blob, "foto.jpg");
  formData.set("crop", photo.crop);
  if (photo.takenOn) formData.set("takenOn", photo.takenOn);
  if (photo.reframe) formData.set("reframe", "1");
}

/** Elegir y encuadrar la foto en una ventana, sin salir del formulario. `picker` se pone junto al botón. */
export function useFormPhoto({
  source,
  photo,
  onPhoto,
  previews,
}: {
  /** Foto guardada que se puede reencuadrar, al editar. */
  source?: string;
  photo: FormPhoto | null;
  onPhoto: (photo: FormPhoto) => void;
  /** Dónde se verá la foto; por defecto, los lugares de una mascota. */
  previews?: readonly PreviewShape[];
}): { start: () => void; opening: boolean; failed: boolean; picker: ReactNode } {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<EditablePhoto | null>(null);
  const origin = useRef<{ takenOn: string | null; reframe: boolean }>({ takenOn: null, reframe: false });
  const [opening, startOpening] = useTransition();
  const [failed, setFailed] = useState(false);

  const show = (load: () => Promise<{ opened: EditablePhoto | null; takenOn: string | null }>, reframe: boolean) => {
    setFailed(false);
    startOpening(async () => {
      const { opened, takenOn } = await load().catch(() => ({ opened: null, takenOn: null }));
      if (opened) {
        origin.current = { takenOn, reframe };
        setOpen(opened);
      } else setFailed(true);
    });
  };

  const choose = () => input.current?.click();
  const start = () => {
    // Con foto guardada se abre directo en el encuadre; ahí mismo se puede elegir otra.
    if (!source || photo) return choose();
    show(async () => {
      const response = await fetch(source);
      return { opened: response.ok ? await openPhoto(await response.blob()) : null, takenOn: null };
    }, true);
  };

  const picker = (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        data-testid="form-photo"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Permite elegir otra vez la misma foto.
          event.currentTarget.value = "";
          if (!file) return;
          show(async () => {
            const [opened, takenOn] = await Promise.all([openPhoto(file), readTakenOn(file)]);
            return { opened, takenOn };
          }, false);
        }}
      />
      <PhotoWindow
        photo={open}
        opening={opening}
        previews={previews}
        onChooseOther={choose}
        onClose={() => setOpen(null)}
        onUse={(draft) => {
          if (photo) URL.revokeObjectURL(photo.url);
          onPhoto({ ...draft, ...origin.current });
          setOpen(null);
        }}
      />
    </>
  );
  return { start, opening, failed, picker };
}
