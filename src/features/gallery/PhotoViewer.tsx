"use client";

import Link from "next/link";
import { type KeyboardEvent, type TouchEvent, useEffect, useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Button, DatePicker } from "@/design-system/primitives";
import { changePhotoDate, deleteGalleryPhoto } from "@/features/animals/photo-actions";
import { getMessages } from "@/i18n";
import type { PhotoView } from "./Gallery";
import type { PickTarget } from "./PhotoPicker";
import styles from "./PhotoViewer.module.css";

/** Distancia (px) a partir de la cual deslizar el dedo cambia de foto. */
const SWIPE = 48;

type PhotoViewerProps = {
  animalId: string;
  name: string;
  photos: PhotoView[];
  /** Foto abierta, o null si está cerrada. */
  openId: string | null;
  mainId: string | null;
  canEdit: boolean;
  choosing: boolean;
  /** No se pudo cambiar la principal. */
  failed: boolean;
  /** Hoy en la zona de la persona (AAAA-MM-DD). */
  today: string;
  onShow: (id: string) => void;
  /** Ver las fotos de su festejo. */
  onSwap: (target: PickTarget) => void;
  onChoose: (id: string) => void;
  onClose: () => void;
};

/**
 * Una foto en grande, con todas a la mano (maqueta de la galería): ajustar su
 * encuadre, usarla como principal o eliminarla, siempre preguntando antes.
 */
export function PhotoViewer({
  animalId,
  name,
  photos,
  openId,
  mainId,
  canEdit,
  choosing,
  failed,
  today,
  onShow,
  onSwap,
  onChoose,
  onClose,
}: PhotoViewerProps) {
  const t = getMessages().gallery;
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stripRef = useRef<HTMLUListElement>(null);
  const askRef = useRef<HTMLHeadingElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  /** Dentro de la foto: preguntar antes de eliminar, o corregir su fecha. */
  const [panel, setPanel] = useState<"delete" | "date" | null>(null);
  const [date, setDate] = useState("");
  const [error, setError] = useState(false);
  const [saving, startSaving] = useTransition();
  // La última foto se conserva mientras la ventana se desvanece al cerrar.
  const [last, setLast] = useState<PhotoView | null>(null);

  const index = photos.findIndex((entry) => entry.id === openId);
  const current = photos[index] ?? null;
  if (current && current !== last) setLast(current);
  const photo = current ?? last;
  // Al eliminar, la foto puede desaparecer de la lista antes de pasar a la siguiente: sigue abierta.
  const open = openId !== null && photo !== null;
  const many = photos.length > 1;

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

  useEffect(() => {
    if (!open) return;
    stripRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [open, openId]);

  useEffect(() => {
    if (panel) askRef.current?.focus();
  }, [panel]);

  const show = (id: string | undefined) => {
    if (!id || saving) return;
    setPanel(null);
    setError(false);
    onShow(id);
  };
  const step = (by: number) => {
    if (many && !panel) show(photos[(index + by + photos.length) % photos.length]?.id);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  };
  const onTouchEnd = (event: TouchEvent) => {
    const moved = touch.current === null ? 0 : (event.changedTouches[0]?.clientX ?? touch.current) - touch.current;
    touch.current = null;
    if (Math.abs(moved) > SWIPE) step(moved < 0 ? 1 : -1);
  };

  const cancelPanel = () => {
    const from = panel;
    setPanel(null);
    setError(false);
    requestAnimationFrame(() => actionsRef.current?.querySelector<HTMLElement>(`[data-opens="${from}"]`)?.focus());
  };
  const confirmDelete = () => {
    if (!photo) return;
    // La siguiente; si era la última, la anterior.
    const next = photos[index + 1] ?? photos[index - 1];
    setError(false);
    startSaving(async () => {
      const deleted = await deleteGalleryPhoto(animalId, photo.id).catch(() => false);
      if (!deleted) {
        setError(true);
        return;
      }
      setPanel(null);
      if (next) onShow(next.id);
      else onClose();
    });
  };

  const saveDate = () => {
    if (!photo || !date) return;
    setError(false);
    startSaving(async () => {
      const saved = date === photo.iso && photo.ownDate ? true : await changePhotoDate(animalId, photo.id, date).catch(() => false);
      if (saved) cancelPanel();
      else setError(true);
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className={`${styles.viewer} toneInk`}
      aria-label={t.carousel(name)}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        // Escape cancela primero la pregunta.
        if (panel || saving) {
          event.preventDefault();
          if (!saving) cancelPanel();
        }
      }}
      onClose={() => {
        setPanel(null);
        setError(false);
        onClose();
      }}
    >
      {photo ? (
        <div className={styles.content}>
          <div className={styles.bar}>
            <span className={styles.barTitle}>{t.carousel(name)}</span>
            <button type="button" className={styles.round} aria-label={t.close} disabled={saving} onClick={() => dialogRef.current?.close()}>
              <Icon name="x" />
            </button>
          </div>

          <div
            className={styles.stage}
            onTouchStart={(event) => {
              touch.current = event.touches.length === 1 ? (event.touches[0]?.clientX ?? null) : null;
            }}
            onTouchEnd={onTouchEnd}
          >
            {/* Foto privada: no pasa por la optimización de Next. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={photo.id} src={photo.large} alt={photo.alt} className={styles.photo} />
            {many && !panel ? (
              <>
                <button type="button" className={styles.arrow} data-side="previous" aria-label={t.previous} onClick={() => step(-1)}>
                  <Icon name="chevronLeft" />
                </button>
                <button type="button" className={styles.arrow} data-side="next" aria-label={t.next} onClick={() => step(1)}>
                  <Icon name="chevronRight" />
                </button>
              </>
            ) : null}
          </div>

          {panel === "delete" ? (
            <div key="ask" className={styles.side} role="group" aria-labelledby={`${uid}ask`}>
              <h2 id={`${uid}ask`} ref={askRef} tabIndex={-1} className={styles.askTitle}>
                {t.deleteTitle}
              </h2>
              <p className={styles.detail}>
                {t.deleteText}
                {photo.id === mainId && many ? ` ${t.deleteMain}` : null}
              </p>
              {error ? (
                <p role="alert" className={styles.error}>
                  {t.deleteFailed}
                </p>
              ) : null}
              <div className={styles.actions}>
                <Button block className={styles.confirm} loading={saving} loadingLabel={t.deleting} onClick={confirmDelete}>
                  <Icon name="trash" />
                  {t.deleteConfirm}
                </Button>
                <Button block variant="ghost" disabled={saving} onClick={cancelPanel}>
                  {getMessages().ui.cancel}
                </Button>
              </div>
            </div>
          ) : panel === "date" ? (
            <div key="date" className={styles.side} role="group" aria-labelledby={`${uid}date-title`}>
              <h2 id={`${uid}date-title`} ref={askRef} tabIndex={-1} className={styles.askTitle}>
                {t.dateTitle}
              </h2>
              <p className={styles.detail}>{t.dateText}</p>
              <label htmlFor={`${uid}date`} className="visuallyHidden">
                {t.dateField}
              </label>
              <DatePicker id={`${uid}date`} defaultValue={photo.iso} max={today} today={today} disabled={saving} onValueChange={setDate} />
              {error ? (
                <p role="alert" className={styles.error}>
                  {t.dateFailed}
                </p>
              ) : null}
              <div className={styles.actions}>
                <Button block loading={saving} loadingLabel={t.dateSaving} onClick={saveDate}>
                  {t.dateSave}
                </Button>
                <Button block variant="ghost" disabled={saving} onClick={cancelPanel}>
                  {getMessages().ui.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <div key="info" className={styles.side}>
              <div className={styles.info} aria-live="polite">
                <h2 className={styles.title}>{photo.title}</h2>
                {photo.id === mainId ? (
                  <span className={styles.main}>
                    <Icon name="check" size="sm" />
                    {t.main}
                  </span>
                ) : null}
                <p className={styles.detail}>
                  {photo.detail ? `${photo.detail} · ` : null}
                  {t.position(Math.max(0, index) + 1, photos.length)}
                </p>
                {photo.ownDate ? null : <p className={styles.source}>{t.noOwnDate}</p>}
              </div>
              {failed ? (
                <p role="alert" className={styles.error}>
                  {t.mainFailed}
                </p>
              ) : null}
              {canEdit ? (
                <div ref={actionsRef} className={styles.actions}>
                  <Link href={`/mis-mascotas/${animalId}/foto?foto=${photo.id}&encuadrar=1`} className={styles.action}>
                    <Icon name="crop" />
                    {t.reframe}
                  </Link>
                  <button
                    type="button"
                    className={styles.action}
                    data-opens="date"
                    onClick={() => {
                      setDate(photo.iso);
                      setPanel("date");
                    }}
                  >
                    <Icon name="calendar" />
                    {t.change}
                  </button>
                  {photo.id === mainId ? null : (
                    <button type="button" className={styles.action} disabled={choosing} onClick={() => onChoose(photo.id)}>
                      <Icon name="check" />
                      {t.useAsMain}
                    </button>
                  )}
                  {photo.milestone ? (
                    <button
                      type="button"
                      className={styles.action}
                      aria-haspopup="dialog"
                      onClick={() => onSwap({ milestone: photo.milestone!, label: photo.title })}
                    >
                      <Icon name="images" />
                      {t.eventPhotos(photo.title)}
                    </button>
                  ) : null}
                  <button type="button" className={styles.action} data-tone="danger" data-opens="delete" onClick={() => setPanel("delete")}>
                    <Icon name="trash" />
                    {t.delete}
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {many ? (
            <ul ref={stripRef} role="list" className={styles.strip} data-hidden={panel ? true : undefined} inert={panel !== null}>
              {photos.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={styles.thumb}
                    aria-label={t.see(entry.title)}
                    aria-current={entry.id === photo.id || undefined}
                    onClick={() => show(entry.id)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={entry.thumbnail} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
