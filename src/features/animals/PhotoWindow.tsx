"use client";

import { useCallback, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import { type Crop, centeredCrop } from "./crop";
import { PhotoCropper, type PreviewShape } from "./PhotoCropper";
import { cropPreview, type EditablePhoto, prepareUpload, rotatePhoto } from "./reduce-photo";
import styles from "./PhotoWindow.module.css";

/** Foto ya encuadrada que espera a que se guarde el formulario. */
export type PhotoDraft = {
  blob: Blob;
  /** «left,top,size», como lo espera el servidor. */
  crop: string;
  /** Vista previa del recorte (blob:). */
  url: string;
};

/** Encuadrar la foto en una ventana, sin salir del formulario. */
export function PhotoWindow({
  photo,
  opening,
  previews,
  onChooseOther,
  onUse,
  onClose,
}: {
  /** Foto abierta, o null si la ventana está cerrada. */
  photo: EditablePhoto | null;
  opening: boolean;
  previews?: readonly PreviewShape[];
  onChooseOther: () => void;
  onUse: (draft: PhotoDraft) => void;
  onClose: () => void;
}) {
  const t = getMessages().animalForm.page;
  // Se conserva mientras la ventana se va.
  const [last, setLast] = useState(photo);
  if (photo && photo !== last) setLast(photo);
  return (
    <Sheet open={photo !== null} title={t.photoWindow} wide onClose={onClose}>
      {last ? (
        <Framing key={last.url} opened={last} opening={opening} previews={previews} onChooseOther={onChooseOther} onUse={onUse} onClose={onClose} />
      ) : null}
    </Sheet>
  );
}

function Framing({
  opened,
  opening,
  previews,
  onChooseOther,
  onUse,
  onClose,
}: {
  opened: EditablePhoto;
  opening: boolean;
  previews?: readonly PreviewShape[];
  onChooseOther: () => void;
  onUse: (draft: PhotoDraft) => void;
  onClose: () => void;
}) {
  const t = getMessages().animalForm.page;
  const [photo, setPhoto] = useState(opened);
  const [crop, setCrop] = useState<Crop>(() => centeredCrop(opened));
  const [working, startWorking] = useTransition();
  const [failed, setFailed] = useState(false);
  const onCropChange = useCallback((update: (crop: Crop) => Crop) => setCrop(update), []);
  const busy = working || opening;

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
      setFailed(false);
      const [prepared, url] = await Promise.all([prepareUpload(photo, crop), cropPreview(photo, crop)]);
      if (prepared && url) onUse({ ...prepared, url });
      else setFailed(true);
    });

  return (
    <PhotoCropper
      photo={photo}
      crop={crop}
      onCropChange={onCropChange}
      onRotate={rotate}
      onReset={() => setCrop(centeredCrop(photo))}
      onChooseOther={onChooseOther}
      busy={busy}
      previews={previews}
      footer={
        <>
          <p className={styles.note} role={failed ? "alert" : undefined}>
            <Icon name={failed ? "warning" : "shieldCheck"} size="sm" />
            {failed ? t.photoUnreadable : t.photoNote}
          </p>
          <div className={styles.actions}>
            <Button onClick={use} loading={working} loadingLabel={getMessages().animalPhoto.preparing} disabled={opening}>
              {t.usePhoto}
            </Button>
            <Button variant="secondary" onClick={onClose} disabled={working}>
              {getMessages().ui.cancel}
            </Button>
          </div>
        </>
      }
    />
  );
}
