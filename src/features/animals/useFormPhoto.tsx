"use client";

import { type ReactNode, useRef, useState, useTransition } from "react";
import { type PhotoDraft, PhotoWindow, type UsePhoto } from "./PhotoWindow";
import type { PreviewShape } from "./PhotoCropper";
import { readTakenOn } from "./photo-date";
import { type EditablePhoto, openPhoto } from "./reduce-photo";

/** Foto elegida en la página; se envía con el formulario. */
export type FormPhoto = PhotoDraft & { takenOn: string | null; reframe: boolean };

/** Tableta y computadora: todo en una página. Igual que en FormShell.module.css. */
export const isWide = () => window.matchMedia("(width >= 43.75rem)").matches;

/** Agrega la foto al envío, si hay. La leen storePhoto() y saveFormPhoto(). */
export function appendPhoto(formData: FormData, photo: FormPhoto | null) {
  if (!photo) return;
  formData.set("photo", photo.blob, "foto.jpg");
  formData.set("crop", photo.crop);
  if (photo.takenOn) formData.set("takenOn", photo.takenOn);
  if (photo.reframe) formData.set("reframe", "1");
}

export type PhotoPicker = {
  /** Abre la foto guardada en el encuadre o, si no hay, elige una. */
  start: () => void;
  /** Elige siempre una foto nueva. */
  choose: () => void;
  /** Encuadra un archivo que ya se eligió. */
  open: (file: File) => void;
  opening: boolean;
  failed: boolean;
  /** El campo de archivo y la ventana: van una vez en el formulario. */
  element: ReactNode;
};

/** Elegir y encuadrar una foto en una ventana, sin salir de donde se está. */
export function useFormPhoto({
  source,
  name,
  photo = null,
  onPhoto,
  previews,
}: {
  /** Foto guardada que se puede reencuadrar, al editar. */
  source?: string;
  /** De quién es la foto. */
  name?: string;
  /** La que espera a que se guarde el formulario. */
  photo?: FormPhoto | null;
  /** Si la guarda ahí mismo, la ventana espera y muestra el error que devuelva. */
  onPhoto: UsePhoto<FormPhoto>;
  /** Dónde se verá la foto; por defecto, los lugares de una mascota. */
  previews?: readonly PreviewShape[];
}): PhotoPicker {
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

  const openFile = (file: File) =>
    show(async () => {
      const [opened, takenOn] = await Promise.all([openPhoto(file), readTakenOn(file)]);
      return { opened, takenOn };
    }, false);
  const choose = () => input.current?.click();
  const start = () => {
    // Con foto guardada se abre directo en el encuadre; ahí mismo se puede elegir otra.
    if (!source || photo) return choose();
    show(async () => {
      const response = await fetch(source);
      return { opened: response.ok ? await openPhoto(await response.blob()) : null, takenOn: null };
    }, true);
  };

  const element = (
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
          if (file) openFile(file);
        }}
      />
      <PhotoWindow
        photo={open}
        name={name}
        opening={opening}
        previews={previews}
        onChooseOther={choose}
        onClose={() => setOpen(null)}
        onUse={async (draft) => {
          const error = await onPhoto({ ...draft, ...origin.current });
          if (error) return error;
          if (photo) URL.revokeObjectURL(photo.url);
          setOpen(null);
          return null;
        }}
      />
    </>
  );
  return { start, choose, open: openFile, opening, failed, element };
}
