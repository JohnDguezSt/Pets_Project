"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { assignPhoto } from "@/features/animals/photo-actions";
import { getMessages } from "@/i18n";
import { AddPhoto } from "./AddPhoto";
import type { PhotoView } from "./Gallery";
import styles from "./PhotoPicker.module.css";

export type PickTarget = {
  /** «birthday-2». */
  milestone: string;
  /** «2 años». */
  label: string;
};

/**
 * Foto de un festejo: subir una nueva o elegir una que ya está en su galería,
 * sin importar su fecha. La que estaba se queda en la galería.
 */
export function PhotoPicker({
  animalId,
  photos,
  target,
  onPicked,
  onClose,
}: {
  animalId: string;
  photos: PhotoView[];
  /** Festejo al que se le elige foto, o null si está cerrada. */
  target: PickTarget | null;
  onPicked: (photoId: string) => void;
  onClose: () => void;
}) {
  const t = getMessages().gallery;
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();
  // Se conserva mientras la hoja se va.
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const open = target !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Al ocultarse la página (Next la conserva), no queda nada abierto.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  const close = () => dialogRef.current?.close();
  const pick = (photo: PhotoView) => {
    if (!last || saving) return;
    if (photo.milestone === last.milestone) return close();
    setFailed(false);
    startSaving(async () => {
      const saved = await assignPhoto(animalId, photo.id, last.milestone).catch(() => false);
      if (!saved) {
        setFailed(true);
        return;
      }
      onPicked(photo.id);
      close();
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.sheet}
      aria-labelledby={titleId}
      onClose={() => {
        setFailed(false);
        onClose();
      }}
      // Tocar fuera de la hoja (el fondo) la cierra.
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      {last ? (
        <div className={styles.content}>
          <div className={styles.head}>
            <h2 id={titleId} className={styles.title}>
              {t.pickTitle(last.label)}
            </h2>
            <button type="button" className={styles.close} aria-label={t.close} onClick={close}>
              <Icon name="x" />
            </button>
          </div>
          <p className={styles.text}>{t.pickText}</p>
          <AddPhoto animalId={animalId} milestone={last.milestone} look="sheet">
            <Icon name="camera" />
            {t.pickUpload}
          </AddPhoto>
          <h3 className={styles.subtitle}>{t.pickExisting}</h3>
          {saving ? (
            <p role="status" className={styles.text}>
              {t.dateSaving}
            </p>
          ) : null}
          {failed ? (
            <p role="alert" className={styles.error}>
              {t.pickFailed}
            </p>
          ) : null}
          <ul role="list" className={styles.grid} aria-busy={saving}>
            {photos.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  className={styles.option}
                  aria-label={t.pickUse(photo.date, photo.milestone ? photo.title : null)}
                  aria-pressed={photo.milestone === last.milestone}
                  onClick={() => pick(photo)}
                >
                  {/* Foto privada: no pasa por la optimización de Next. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.thumbnail} alt="" loading="lazy" />
                  {photo.milestone ? (
                    <span className={styles.tag}>
                      <Icon name="cake" size="sm" />
                      {photo.title}
                    </span>
                  ) : null}
                </button>
                <span className={styles.day}>{photo.date}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </dialog>
  );
}
