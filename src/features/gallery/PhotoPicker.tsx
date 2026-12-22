"use client";

import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { MAX_MILESTONE_PHOTOS } from "@/domain/celebrations/celebrations";
import { assignPhoto, chooseCoverPhoto } from "@/features/animals/photo-actions";
import { getMessages } from "@/i18n";
import { AddPhoto } from "./AddPhoto";
import type { PhotoView } from "./gallery-context";
import styles from "./PhotoPicker.module.css";

export type PickTarget = {
  /** «birthday-2». */
  milestone: string;
  /** «2 años». */
  label: string;
};

/**
 * Las fotos de un festejo (hasta 10): verlas, elegir la portada, quitar una
 * (se queda en la galería) y agregar más, nuevas o de su galería.
 */
export function PhotoPicker({
  animalId,
  photos,
  target,
  canEdit,
  onView,
  onClose,
}: {
  animalId: string;
  photos: PhotoView[];
  /** Festejo que se está viendo, o null si está cerrada. */
  target: PickTarget | null;
  canEdit: boolean;
  /** Ver una foto en grande. */
  onView: (photoId: string) => void;
  onClose: () => void;
}) {
  const t = getMessages().gallery;
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<"full" | "failed" | null>(null);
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
  const leaveRef = useRef(onClose);
  useEffect(() => {
    leaveRef.current = onClose;
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      dialog?.close();
      leaveRef.current();
    };
  }, []);

  useEffect(() => {
    if (selectedId) actionsRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const inEvent = photos.filter((photo) => photo.milestone === last?.milestone);
  const own = [...inEvent.filter((photo) => photo.cover), ...inEvent.filter((photo) => !photo.cover)];
  const rest = photos.filter((photo) => photo.milestone !== last?.milestone);
  const selected = own.find((photo) => photo.id === selectedId) ?? null;
  const full = own.length >= MAX_MILESTONE_PHOTOS;
  const close = () => dialogRef.current?.close();

  const save = (change: () => ReturnType<typeof assignPhoto>) => {
    if (saving) return;
    setError(null);
    startSaving(async () => {
      const result = await change().catch(() => "failed" as const);
      if (result !== "saved") {
        setError(result);
        return;
      }
      setSelectedId(null);
      // El botón que se tocó cambia de lugar o desaparece.
      titleRef.current?.focus();
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.sheet}
      aria-labelledby={titleId}
      onClose={() => {
        setError(null);
        setSelectedId(null);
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
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>
              {last.label}
            </h2>
            <button type="button" className={styles.close} aria-label={t.close} onClick={close}>
              <Icon name="x" />
            </button>
          </div>
          <p className={styles.text}>
            {own.length === 0
              ? t.eventEmpty(MAX_MILESTONE_PHOTOS)
              : `${t.eventCount(own.length, MAX_MILESTONE_PHOTOS)}${canEdit ? ` ${t.eventHint}` : ""}`}
          </p>
          {own.length > 0 ? (
            <ul role="list" className={styles.grid}>
              {own.map((photo) => (
                <PhotoOption
                  key={photo.id}
                  photo={photo}
                  label={t.pickOwn(photo.date)}
                  pressed={canEdit ? photo === selected : undefined}
                  onClick={() => (canEdit ? setSelectedId(photo === selected ? null : photo.id) : onView(photo.id))}
                >
                  {photo.cover ? (
                    <>
                      <Icon name="check" size="sm" />
                      {t.cover}
                    </>
                  ) : null}
                </PhotoOption>
              ))}
            </ul>
          ) : null}
          {selected ? (
            <div key={selected.id} ref={actionsRef} className={styles.actions}>
              <button type="button" className={styles.action} onClick={() => onView(selected.id)}>
                <Icon name="image" />
                {t.viewLarge}
              </button>
              {selected.cover ? null : (
                <button
                  type="button"
                  className={styles.action}
                  disabled={saving}
                  onClick={() => save(() => chooseCoverPhoto(animalId, selected.id))}
                >
                  <Icon name="check" />
                  {t.useAsCover}
                </button>
              )}
              <button
                type="button"
                className={styles.action}
                disabled={saving}
                onClick={() => save(() => assignPhoto(animalId, selected.id, null))}
              >
                <Icon name="x" />
                {t.removeFrom(last.label)}
              </button>
            </div>
          ) : null}
          {saving ? (
            <p role="status" className={styles.text}>
              {t.dateSaving}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className={styles.error}>
              {error === "full" ? t.eventFull(MAX_MILESTONE_PHOTOS) : t.pickFailed}
            </p>
          ) : null}
          {!canEdit ? null : full ? (
            <p className={styles.full}>{t.eventFull(MAX_MILESTONE_PHOTOS)}</p>
          ) : (
            <>
              <AddPhoto animalId={animalId} milestone={last.milestone} look="sheet">
                <Icon name="camera" />
                {t.pickUpload}
              </AddPhoto>
              {rest.length > 0 ? (
                <>
                  <h3 className={styles.subtitle}>{t.pickExisting}</h3>
                  <ul role="list" className={styles.grid}>
                    {rest.map((photo) => (
                      <PhotoOption
                        key={photo.id}
                        photo={photo}
                        label={t.pickUse(photo.date, photo.milestone ? photo.title : null)}
                        onClick={() => save(() => assignPhoto(animalId, photo.id, last.milestone))}
                      >
                        {photo.milestone ? (
                          <>
                            <Icon name="cake" size="sm" />
                            {photo.title}
                          </>
                        ) : null}
                      </PhotoOption>
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </dialog>
  );
}

function PhotoOption({
  photo,
  label,
  pressed,
  onClick,
  children,
}: {
  photo: PhotoView;
  label: string;
  pressed?: boolean;
  onClick: () => void;
  /** Marca bajo la fecha. */
  children: ReactNode;
}) {
  return (
    <li className={styles.item}>
      <button type="button" className={styles.option} aria-label={label} aria-pressed={pressed} onClick={onClick}>
        {/* Foto privada: no pasa por la optimización de Next. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.thumbnail} alt="" loading="lazy" />
      </button>
      <span className={styles.day}>{photo.date}</span>
      {children ? <span className={styles.mark}>{children}</span> : null}
    </li>
  );
}
