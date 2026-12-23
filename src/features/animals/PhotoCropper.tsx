"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { type Crop, MAX_ZOOM, MIN_ZOOM, type Size, displayedSize, moveCrop, zoomCrop } from "./crop";
import styles from "./PhotoCropper.module.css";

export type PreviewShape = "card" | "wide" | "round";

type PhotoCropperProps = {
  photo: Size & { url: string };
  crop: Crop;
  /** Recibe una función para actualizar el encuadre a partir del vigente. */
  onCropChange: (update: (crop: Crop) => Crop) => void;
  onRotate: () => void;
  onReset: () => void;
  onChooseOther: () => void;
  /** Al final de la columna de controles (en escritorio, junto al editor): nota y botones del formulario. */
  footer?: ReactNode;
  busy?: boolean;
  /** Formas de la vista previa; por defecto, las de una mascota. */
  previews?: readonly PreviewShape[];
};

/** Paso del teclado y de los botones. */
const MOVE_STEP = 0.02;
const ZOOM_STEP = 1.15;

/**
 * Editor para encuadrar la foto en un cuadrado: arrastrar para mover,
 * pellizcar, rueda o deslizador para acercar, girar 90° y vista previa en
 * los tamaños de la app. Sin dependencias: eventos de puntero nativos.
 */
export function PhotoCropper({
  photo,
  crop,
  onCropChange,
  onRotate,
  onReset,
  onChooseOther,
  footer,
  busy = false,
  previews = ["card", "wide", "round"],
}: PhotoCropperProps) {
  const t = getMessages().animalPhoto.cropper;
  const id = useId();
  const windowRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [dragging, setDragging] = useState(false);

  const size = displayedSize(photo, crop.zoom);
  const vars = {
    "--crop-w": size.width,
    "--crop-x": crop.x,
    "--crop-y": crop.y,
  } as CSSProperties;

  /** Posición de un punto de la pantalla dentro del marco (0–1). */
  function inFrame(clientX: number, clientY: number) {
    const rect = windowRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: 0.5, y: 0.5, width: 1 };
    return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height, width: rect.width };
  }

  // Rueda del ratón: se registra a mano para poder evitar que la página se desplace.
  useEffect(() => {
    const element = windowRef.current;
    if (!element) return;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const rect = element!.getBoundingClientRect();
      const focus = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
      const factor = Math.exp(-event.deltaY * 0.002);
      onCropChange((current) => zoomCrop(photo, current, current.zoom * factor, focus));
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [photo, onCropChange]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (busy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const all = pointers.current;
    const previous = all.get(event.pointerId);
    if (!previous) return;
    const next = { x: event.clientX, y: event.clientY };

    if (all.size === 1) {
      const { width } = inFrame(next.x, next.y);
      const dx = (next.x - previous.x) / width;
      const dy = (next.y - previous.y) / width;
      onCropChange((current) => moveCrop(photo, current, dx, dy));
    } else if (all.size === 2) {
      // Pellizcar: el zoom sigue la distancia entre los dos dedos.
      const other = [...all.entries()].find(([key]) => key !== event.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(next.x - other.x, next.y - other.y);
        if (before > 0) {
          const focus = inFrame((next.x + other.x) / 2, (next.y + other.y) / 2);
          onCropChange((current) => zoomCrop(photo, current, current.zoom * (after / before), focus));
        }
      }
    }
    all.set(event.pointerId, next);
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) setDragging(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? MOVE_STEP * 5 : MOVE_STEP;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) {
      onCropChange((current) => moveCrop(photo, current, move[0], move[1]));
    } else if (event.key === "+" || event.key === "=") {
      onCropChange((current) => zoomCrop(photo, current, current.zoom * ZOOM_STEP));
    } else if (event.key === "-" || event.key === "_") {
      onCropChange((current) => zoomCrop(photo, current, current.zoom / ZOOM_STEP));
    } else {
      return;
    }
    event.preventDefault();
  }

  const zoomTo = (zoom: number) => onCropChange((current) => zoomCrop(photo, current, zoom));
  const picture = (className: string | undefined) => (
    // Vista local (blob:), no pasa por la optimización de Next.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo.url} alt="" className={className} draggable={false} />
  );
  const previewLabels = { card: t.previewCard, wide: t.previewProfile, round: t.previewRound };
  const zoomPercent = ((crop.zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100;

  return (
    <div className={styles.cropper} style={vars} data-cropper="">
      <div className={styles.stage} data-dragging={dragging || undefined}>
        <div className={styles.frame}>
          {picture(`${styles.picture} ${styles.outside}`)}
          <div
            ref={windowRef}
            className={styles.window}
            role="group"
            tabIndex={0}
            aria-label={t.label}
            aria-describedby={`${id}-keys`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onKeyDown={onKeyDown}
          >
            {picture(styles.picture)}
            <span className={styles.guides} aria-hidden="true" />
          </div>
        </div>
        {dragging ? null : (
          <span className={styles.hint} aria-hidden="true">
            <Icon name="move" size="sm" />
            <span className={styles.hintTouch}>{t.dragHint}</span>
            <span className={styles.hintWheel}>{t.dragHintWheel}</span>
          </span>
        )}
      </div>

      <div className={styles.side}>
        <div className={styles.zoom}>
          <label htmlFor={`${id}-zoom`} className={styles.zoomLabel}>
            {t.zoom}
            <span aria-hidden="true">{t.zoomValue(crop.zoom)}</span>
          </label>
          <button
            type="button"
            className={styles.round}
            aria-label={t.zoomOut}
            onClick={() => zoomTo(crop.zoom / ZOOM_STEP)}
            disabled={busy || crop.zoom <= MIN_ZOOM}
          >
            <Icon name="minus" />
          </button>
          <input
            id={`${id}-zoom`}
            className={styles.range}
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={crop.zoom}
            aria-valuetext={t.zoomValue(crop.zoom)}
            style={{ "--fill": `${zoomPercent}%` } as CSSProperties}
            onChange={(event) => zoomTo(Number(event.currentTarget.value))}
            disabled={busy}
          />
          <button
            type="button"
            className={styles.round}
            aria-label={t.zoomIn}
            onClick={() => zoomTo(crop.zoom * ZOOM_STEP)}
            disabled={busy || crop.zoom >= MAX_ZOOM}
          >
            <Icon name="plus" />
          </button>
          <button type="button" className={styles.round} aria-label={t.rotate} onClick={onRotate} disabled={busy}>
            <Icon name="rotateCw" />
          </button>
        </div>

        <div className={styles.tools}>
          <button type="button" className={styles.tool} onClick={onChooseOther} disabled={busy}>
            <Icon name="image" size="sm" />
            {t.chooseOther}
          </button>
          <button type="button" className={styles.tool} onClick={onReset} disabled={busy}>
            <Icon name="undo" size="sm" />
            {t.reset}
          </button>
        </div>

        <section className={styles.previews} aria-labelledby={`${id}-previews`}>
          <h2 id={`${id}-previews`} className={styles.previewTitle}>
            {t.previewTitle}
          </h2>
          <div className={styles.previewRow}>
            {previews.map((shape) => (
              <figure key={shape} className={styles.preview}>
                <span className={styles.previewBox} data-shape={shape}>
                  <span className={styles.previewSquare}>{picture(styles.picture)}</span>
                </span>
                <figcaption>{previewLabels[shape]}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <p id={`${id}-keys`} className={styles.keys}>
          <span className="visuallyHidden">{t.instructions}</span>
          <span className={styles.keysVisual} aria-hidden="true">
            <Icon name="keyboard" size="sm" />
            {t.keyboard} <kbd>←</kbd>
            <kbd>→</kbd>
            <kbd>↑</kbd>
            <kbd>↓</kbd> {t.keyboardMove} · <kbd>+</kbd>
            <kbd>−</kbd> {t.keyboardZoom}
          </span>
        </p>

        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </div>
    </div>
  );
}
