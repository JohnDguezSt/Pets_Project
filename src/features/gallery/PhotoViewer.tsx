"use client";

import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Button, DatePicker } from "@/design-system/primitives";
import { isStill } from "@/design-system/still";
import { changePhotoDate, deleteGalleryPhoto, savePhoto } from "@/features/animals/photo-actions";
import { appendPhoto, useFormPhoto } from "@/features/animals/useFormPhoto";
import { hasUnsaved, leaveSafely } from "@/features/forms/unsaved";
import { getMessages } from "@/i18n";
import type { PhotoView } from "./gallery-context";
import type { PickTarget } from "./PhotoPicker";
import styles from "./PhotoViewer.module.css";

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

type Panel = "options" | "delete" | "date";

/**
 * Una foto a pantalla completa y sin recortar (maqueta aprobada 2026-12-22).
 * Encima solo van cerrar, opciones, una línea con la edad y la fecha, y la tira
 * de miniaturas; al tocar la foto se ocultan. Lo demás está en «Opciones».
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
  const panelRef = useRef<HTMLDialogElement>(null);
  const panelTitleRef = useRef<HTMLHeadingElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLUListElement>(null);
  /** Solo la foto, sin controles. */
  const [clean, setClean] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  // El contenido se conserva mientras la hoja se va.
  const [lastPanel, setLastPanel] = useState<Panel>("options");
  if (panel && panel !== lastPanel) setLastPanel(panel);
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
  const slides = photos.length > 0 ? photos : photo ? [photo] : [];
  const position = Math.max(0, index);

  // La nueva reemplaza a la que se ve, y sigue abierta.
  const reframer = useFormPhoto({
    source: photo?.full,
    name,
    onPhoto: async (draft) => {
      if (!photo) return null;
      const formData = new FormData();
      appendPhoto(formData, draft);
      const result = await savePhoto(animalId, draft.reframe ? { replaces: photo.id } : {}, formData);
      URL.revokeObjectURL(draft.url);
      if (!result.ok) return result.message;
      setPanel(null);
      onShow(result.photoId);
      return null;
    },
  });

  const latest = useRef(position);
  /** Ancho con el que se colocó la pista: si cambia, su scroll no es de la persona. */
  const width = useRef(0);
  useLayoutEffect(() => {
    latest.current = position;
  });

  const goTo = (target: number, smooth: boolean) => {
    const track = trackRef.current;
    const calm = isStill();
    track?.scrollTo({ left: target * track.clientWidth, behavior: smooth && !calm ? "smooth" : "instant" });
  };

  // Al abrir, o si la lista cambia (se eliminó una), se coloca en su foto sin recorrer las demás.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (open) goTo(latest.current, false);
  }, [open, photos]);

  // Al girar el teléfono o cambiar la ventana, sigue en la misma foto.
  useEffect(() => {
    const track = trackRef.current;
    if (!open || !track) return;
    const observer = new ResizeObserver(() => {
      width.current = track.clientWidth;
      goTo(latest.current, false);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [open]);

  useLayoutEffect(() => {
    const dialog = panelRef.current;
    if (!dialog) return;
    const asking = open && panel !== null;
    if (asking && !dialog.open) dialog.showModal();
    if (!asking && dialog.open) dialog.close();
    // En las opciones, el foco va a la primera.
    if (asking && panel !== "options") panelTitleRef.current?.focus();
  }, [open, panel]);

  // Al ocultarse la página (Next la conserva), no queda nada abierto.
  const mounted = photo !== null;
  const leaveRef = useRef(onClose);
  useEffect(() => {
    leaveRef.current = onClose;
  });
  useEffect(() => {
    if (!mounted) return;
    const dialogs = [panelRef.current, dialogRef.current];
    return () => {
      dialogs.forEach((dialog) => dialog?.close());
      // Oculta ya no recibe el aviso de cierre de las ventanas: se limpia aquí.
      setPanel(null);
      setClean(false);
      leaveRef.current();
    };
  }, [mounted]);

  useEffect(() => {
    if (!open) return;
    stripRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [open, openId]);

  const step = (by: number) => {
    const target = (position + by + photos.length) % photos.length;
    // De la última a la primera no se recorren todas.
    if (many) goTo(target, Math.abs(target - position) === 1);
  };
  const onScroll = () => {
    const track = trackRef.current;
    if (!open || !track || track.clientWidth === 0 || track.clientWidth !== width.current) return;
    const shown = photos[Math.round(track.scrollLeft / track.clientWidth)];
    if (shown && shown.id !== openId) onShow(shown.id);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // Con el teclado, los controles vuelven a la vista.
    setClean(false);
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  };

  const closePanel = () => {
    setPanel(null);
    setError(false);
  };
  const dismissPanel = () => {
    const dialog = panelRef.current;
    if (dialog) leaveSafely(dialog, () => dialog.close());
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
      if (saved) closePanel();
      else setError(true);
    });
  };

  if (!photo) return null;
  const headline = photo.milestone ? photo.title : photo.age;
  return (
    <>
      <dialog
        ref={dialogRef}
        className={`${styles.viewer} toneInk`}
        aria-label={t.carousel(name)}
        data-clean={clean || undefined}
        onKeyDown={onKeyDown}
        onClose={() => {
          setClean(false);
          closePanel();
          onClose();
        }}
      >
        <div
          ref={trackRef}
          className={styles.track}
          role="group"
          aria-label={t.tab}
          tabIndex={0}
          onScroll={onScroll}
          onClick={() => setClean((value) => !value)}
        >
          {slides.map((entry, at) => (
            <div key={entry.id} className={styles.slide} aria-hidden={at !== position || undefined}>
              {/* Solo la que se ve y sus vecinas: completas pesan más. */}
              {Math.abs(at - position) <= 1 ? <FullPhoto photo={entry} /> : null}
            </div>
          ))}
        </div>

        <button type="button" className={styles.round} data-place="close" aria-label={t.close} onClick={() => dialogRef.current?.close()}>
          <Icon name="x" />
        </button>
        {canEdit ? (
          <button
            type="button"
            className={styles.round}
            data-place="options"
            aria-label={t.options}
            aria-haspopup="dialog"
            onClick={() => setPanel("options")}
          >
            <Icon name="ellipsis" />
          </button>
        ) : null}

        <p className={styles.line} aria-live="polite">
          {headline ? <b>{headline}</b> : null}
          <span>
            {headline ? "· " : null}
            {photo.date}
          </span>
          {many ? <span className="visuallyHidden">{t.position(position + 1, photos.length)}</span> : null}
        </p>

        {many ? (
          <>
            <button type="button" className={styles.round} data-place="previous" aria-label={t.previous} onClick={() => step(-1)}>
              <Icon name="chevronLeft" />
            </button>
            <button type="button" className={styles.round} data-place="next" aria-label={t.next} onClick={() => step(1)}>
              <Icon name="chevronRight" />
            </button>
            <ul ref={stripRef} role="list" className={styles.strip}>
              {photos.map((entry, at) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={styles.thumb}
                    aria-label={t.see(entry.title)}
                    aria-current={entry.id === photo.id || undefined}
                    onClick={() => goTo(at, Math.abs(at - position) === 1)}
                  >
                    {/* Foto privada: no pasa por la optimización de Next. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={entry.thumbnail} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </dialog>

      <dialog
        ref={panelRef}
        tabIndex={-1}
        className={styles.panel}
        data-panel={lastPanel}
        aria-labelledby={`${uid}title`}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          if (!saving && !hasUnsaved(event.currentTarget)) return;
          event.preventDefault();
          if (!saving) dismissPanel();
        }}
        onClose={closePanel}
        // Tocar fuera la cierra.
        onClick={(event) => {
          if (event.target === event.currentTarget && !saving) dismissPanel();
        }}
      >
        <div key={lastPanel} className={styles.panelContent}>
          <h2
            id={`${uid}title`}
            ref={panelTitleRef}
            tabIndex={lastPanel === "options" ? undefined : -1}
            className={lastPanel === "options" ? "visuallyHidden" : styles.panelTitle}
          >
            {{ options: t.optionsTitle, delete: t.deleteTitle, date: t.dateTitle }[lastPanel]}
          </h2>
          {lastPanel === "options" ? (
            <>
              <button type="button" className={styles.option} disabled={reframer.opening} onClick={reframer.start}>
                <Icon name="crop" />
                <span>
                  {reframer.opening ? getMessages().animalPhoto.opening : t.reframe}
                  {reframer.failed ? <small role="alert">{getMessages().animalPhoto.reframeFailed}</small> : null}
                </span>
              </button>
              <button
                type="button"
                className={styles.option}
                onClick={() => {
                  setDate(photo.iso);
                  setPanel("date");
                }}
              >
                <Icon name="calendar" />
                <span>
                  {t.change}
                  {photo.ownDate ? null : <small>{t.noOwnDate}</small>}
                </span>
              </button>
              {photo.id === mainId ? (
                <p className={styles.option}>
                  <Icon name="check" />
                  {t.isMain}
                </p>
              ) : (
                <button
                  type="button"
                  className={styles.option}
                  disabled={choosing}
                  onClick={() => {
                    onChoose(photo.id);
                    // Este botón se convierte en un aviso.
                    panelRef.current?.focus();
                  }}
                >
                  <Icon name="check" />
                  {t.useAsMain}
                </button>
              )}
              {failed ? (
                <p role="alert" className={styles.error}>
                  {t.mainFailed}
                </p>
              ) : null}
              {photo.milestone ? (
                <button
                  type="button"
                  className={styles.option}
                  aria-haspopup="dialog"
                  onClick={() => {
                    closePanel();
                    onSwap({ milestone: photo.milestone!, label: photo.title });
                  }}
                >
                  <Icon name="cake" />
                  {t.eventPhotos(photo.title)}
                </button>
              ) : null}
              <button type="button" className={styles.option} data-tone="danger" onClick={() => setPanel("delete")}>
                <Icon name="trash" />
                {t.delete}
              </button>
            </>
          ) : lastPanel === "delete" ? (
            <>
              <p className={styles.detail}>
                {t.deleteText}
                {photo.id === mainId && many ? ` ${t.deleteMain}` : null}
              </p>
              {error ? (
                <p role="alert" className={styles.error}>
                  {t.deleteFailed}
                </p>
              ) : null}
              <Button block variant="danger" loading={saving} loadingLabel={t.deleting} onClick={confirmDelete}>
                <Icon name="trash" />
                {t.deleteConfirm}
              </Button>
            </>
          ) : (
            <>
              <p data-draft={date ?? ""} className={styles.detail}>
                {t.dateText}
              </p>
              <label htmlFor={`${uid}date`} className="visuallyHidden">
                {t.dateField}
              </label>
              <DatePicker id={`${uid}date`} defaultValue={photo.iso} max={today} today={today} disabled={saving} onValueChange={setDate} />
              {error ? (
                <p role="alert" className={styles.error}>
                  {t.dateFailed}
                </p>
              ) : null}
              <Button block loading={saving} loadingLabel={t.dateSaving} onClick={saveDate}>
                {t.dateSave}
              </Button>
            </>
          )}
          {lastPanel === "options" ? null : (
            <Button block variant="ghost" disabled={saving} onClick={dismissPanel}>
              {getMessages().ui.cancel}
            </Button>
          )}
        </div>
      </dialog>
      {reframer.element}
    </>
  );
}

/** La foto completa; las muy antiguas solo tienen su versión recortada. */
function FullPhoto({ photo }: { photo: PhotoView }) {
  const [src, setSrc] = useState(photo.full);
  return (
    // Foto privada: no pasa por la optimización de Next.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={photo.alt} className={styles.photo} draggable={false} onError={() => setSrc(photo.large)} />
  );
}
