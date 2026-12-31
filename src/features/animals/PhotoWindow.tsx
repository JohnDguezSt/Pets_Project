"use client";

import { useCallback, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import { type Crop, centeredCrop } from "./crop";
import { PhotoCropper, type PreviewShape } from "./PhotoCropper";
import { cropPreview, type EditablePhoto, prepareUpload, rotatePhoto } from "./reduce-photo";
import styles from "./PhotoWindow.module.css";

/** Foto ya encuadrada. */
export type PhotoDraft = {
  blob: Blob;
  /** «left,top,size», como lo espera el servidor. */
  crop: string;
  /** Vista previa del recorte (blob:). */
  url: string;
};

/** Con la foto lista: puede guardarla ahí mismo y devolver el error que ve la persona. */
export type UsePhoto<T> = (photo: T) => void | Promise<string | null>;

type PhotoWindowProps = {
  opening: boolean;
  previews?: readonly PreviewShape[];
  onChooseOther: () => void;
  onUse: UsePhoto<PhotoDraft>;
  onClose: () => void;
};

/** Encuadrar la foto en una ventana, sin salir de donde se está. */
export function PhotoWindow({
  photo,
  name,
  ...props
}: PhotoWindowProps & {
  /** Foto abierta, o null si la ventana está cerrada. */
  photo: EditablePhoto | null;
  /** De quién es la foto. */
  name?: string;
}) {
  const t = getMessages().animalForm.page;
  // Se conserva mientras la ventana se va.
  const [last, setLast] = useState(photo);
  if (photo && photo !== last) setLast(photo);
  return (
    <Sheet open={photo !== null} title={t.photoWindow} kicker={name || t.photo} icon="crop" wide onClose={props.onClose}>
      {last ? <Framing key={last.url} opened={last} {...props} /> : null}
    </Sheet>
  );
}

function Framing({ opened, opening, previews, onChooseOther, onUse, onClose }: PhotoWindowProps & { opened: EditablePhoto }) {
  const t = getMessages().animalForm.page;
  const [photo, setPhoto] = useState(opened);
  const [crop, setCrop] = useState<Crop>(() => centeredCrop(opened));
  const [working, startWorking] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const onCropChange = useCallback((update: (crop: Crop) => Crop) => setCrop(update), []);

  const rotate = () =>
    startWorking(async () => {
      const rotated = await rotatePhoto(photo);
      if (!rotated) return;
      URL.revokeObjectURL(photo.url);
      setPhoto(rotated);
      setCrop(centeredCrop(rotated));
    });

  const use = () =>
    startWorking(async () => {
      setError(null);
      const [prepared, url] = await Promise.all([prepareUpload(photo, crop), cropPreview(photo, crop)]);
      setError(prepared && url ? ((await onUse({ ...prepared, url })) ?? null) : t.photoUnreadable);
    });

  return (
    <>
      <PhotoCropper
        photo={photo}
        crop={crop}
        onCropChange={onCropChange}
        onRotate={rotate}
        onReset={() => setCrop(centeredCrop(photo))}
        onChooseOther={onChooseOther}
        busy={working || opening}
        previews={previews}
      />
      <p data-draft={`${photo.url} ${JSON.stringify(crop)}`} className={styles.note} role={error ? "alert" : undefined}>
        <Icon name={error ? "warning" : "shieldCheck"} size="sm" />
        {error ?? t.photoNote}
      </p>
      <SheetFoot>
        <Button variant="ghost" data-leaves="" onClick={onClose} disabled={working}>
          {getMessages().ui.cancel}
        </Button>
        <Button onClick={use} loading={working} loadingLabel={getMessages().animalPhoto.preparing} disabled={opening}>
          {t.usePhoto}
        </Button>
      </SheetFoot>
    </>
  );
}
