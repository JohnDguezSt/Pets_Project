"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { MAX_BATCH_PHOTOS, MAX_MILESTONE_PHOTOS, parseMilestone } from "@/domain/celebrations/celebrations";
import { centeredCrop } from "@/features/animals/crop";
import { addGalleryPhoto, showAddedPhotos } from "@/features/animals/photo-actions";
import { readTakenOn } from "@/features/animals/photo-date";
import { openPhoto, prepareUpload, reducePhoto } from "@/features/animals/reduce-photo";
import { milestoneLabel } from "@/features/celebrations/labels";
import { leaveSafely } from "@/features/forms/unsaved";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { PhotoView } from "./gallery-context";
import sheet from "./PhotoPicker.module.css";
import styles from "./AddMany.module.css";

export type Batch = { files: File[]; milestone: string | null };

type Item = {
  file: File;
  /** Miniatura para revisarla; null mientras se prepara o si el navegador no sabe leerla. */
  preview: string | null;
  /** Día en que se tomó, según sus metadatos. */
  takenOn: string | null;
  ready: boolean;
  chosen: boolean;
  status: "waiting" | "sending" | "saved" | "failed";
  message?: string;
};

/** Lado de la miniatura (px): suficiente para verla nítida sin gastar memoria. */
const PREVIEW_SIDE = 320;

/** Cuadro centrado de la foto, ya chico: diez fotos de cámara completas no caben en la memoria de un teléfono. */
async function previewOf(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PREVIEW_SIDE;
    canvas
      .getContext("2d")
      ?.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PREVIEW_SIDE, PREVIEW_SIDE);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    return blob && URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

/** Lo que se envía: centrada y con su fecha, igual que el editor sin mover nada. */
async function formOf({ file, takenOn }: Item): Promise<FormData> {
  const form = new FormData();
  const photo = await openPhoto(file);
  const prepared = photo ? await prepareUpload(photo, centeredCrop(photo)) : null;
  if (photo) URL.revokeObjectURL(photo.url);
  if (prepared) {
    form.set("photo", prepared.blob, "foto.jpg");
    form.set("crop", prepared.crop);
  } else {
    form.set("photo", await reducePhoto(file), "foto.jpg");
  }
  if (takenOn) form.set("takenOn", takenOn);
  return form;
}

type AddManyProps = {
  animalId: string;
  /** Lo que se eligió, o null si está cerrada. */
  batch: Batch | null;
  photos: PhotoView[];
  /** Hoy en la zona de la persona (AAAA-MM-DD). */
  today: string;
  /** Al cerrar, con las que se guardaron. */
  onDone: (ids: string[]) => void;
};

/** Varias fotos de una sola vez: revisarlas juntas, ver cuántas van y reintentar solo las que fallen. */
export function AddMany(props: AddManyProps) {
  // Se conserva mientras la hoja se va; cada elección empieza de cero.
  const [last, setLast] = useState<{ batch: Batch; key: number } | null>(null);
  if (props.batch && props.batch !== last?.batch) setLast({ batch: props.batch, key: (last?.key ?? 0) + 1 });
  return last ? <BatchSheet key={last.key} {...props} batch={last.batch} open={props.batch !== null} /> : null;
}

function BatchSheet({
  animalId,
  batch: { files, milestone },
  photos,
  today,
  onDone,
  open,
}: AddManyProps & { batch: Batch; open: boolean }) {
  const t = getMessages().gallery;
  const router = useRouter();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const stopRef = useRef(false);
  /** La pantalla sigue a la vista (Next conserva las que se ocultan). */
  const visible = useRef(true);
  const savedIds = useRef<string[]>([]);
  // Los lugares no cambian mientras se guarda.
  const [max] = useState(() =>
    milestone
      ? Math.max(0, MAX_MILESTONE_PHOTOS - photos.filter((photo) => photo.milestone === milestone).length)
      : MAX_BATCH_PHOTOS,
  );
  const [step, setStep] = useState<"review" | "saving" | "problem" | "done">("review");
  const [stopping, setStopping] = useState(false);
  const [items, setItems] = useState<Item[]>(() =>
    files.map((file, index) => ({
      file,
      preview: null,
      takenOn: null,
      ready: false,
      chosen: index < max,
      status: "waiting",
    })),
  );
  const patch = (index: number, change: Partial<Item>) =>
    setItems((list) => list.map((item, at) => (at === index ? { ...item, ...change } : item)));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    visible.current = true;
    return () => {
      visible.current = false;
      dialog?.close();
    };
  }, []);

  // Una por una, para no llenar la memoria del teléfono.
  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    void (async () => {
      for (const [index, file] of files.entries()) {
        const [preview, day] = await Promise.all([previewOf(file), readTakenOn(file)]);
        if (preview) urls.push(preview);
        if (!active) break;
        // Una fecha futura (cámara mal puesta) no cuenta.
        patch(index, { preview, takenOn: day && day <= today ? day : null, ready: true });
      }
      if (!active) urls.forEach((url) => URL.revokeObjectURL(url));
    })();
    return () => {
      active = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files, today]);

  const chosen = items.filter((item) => item.chosen);
  const saved = chosen.filter((item) => item.status === "saved").length;
  const failed = chosen.filter((item) => item.status === "failed");
  const label = milestoneLabelOf(milestone);

  const finish = async () => {
    const ids = savedIds.current;
    const lastId = ids.at(-1);
    if (!lastId) return onDone([]);
    setStep("done");
    // Sin conexión, las fotos nuevas se verán al volver a entrar.
    await showAddedPhotos().catch(() => undefined);
    // Si ya se fue a otra pantalla, no se le regresa.
    if (visible.current) {
      startTransition(() => router.push(`/mis-mascotas/${animalId}?vista=fotos&foto=${lastId}&aviso=${ids.length > 1 ? "fotos" : "foto"}`));
    }
    onDone(ids);
  };

  const save = async () => {
    const queue = items.flatMap((item, index) => (item.chosen && item.status !== "saved" ? [{ item, index }] : []));
    stopRef.current = false;
    setStopping(false);
    setItems((list) => list.map((item) => (item.status === "failed" ? { ...item, status: "waiting" } : item)));
    setStep("saving");
    titleRef.current?.focus();
    let problems = 0;
    for (const { item, index } of queue) {
      if (stopRef.current) break;
      patch(index, { status: "sending" });
      const result = await formOf(item)
        .then((form) => addGalleryPhoto(animalId, milestone, form))
        .catch(() => ({ ok: false as const, message: t.batch.offline }));
      if (result.ok) savedIds.current.push(result.photoId);
      else problems += 1;
      patch(index, result.ok ? { status: "saved" } : { status: "failed", message: result.message });
    }
    if (problems > 0) {
      setStep("problem");
      titleRef.current?.focus();
    } else {
      await finish();
    }
  };

  const leave = () => (step === "problem" ? void finish() : onDone([]));
  const dismiss = () => dialogRef.current && leaveSafely(dialogRef.current, leave);
  const busy = step === "saving" || step === "done";

  return (
    <dialog
      ref={dialogRef}
      className={sheet.sheet}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) dismiss();
      }}
      // Tocar fuera de la hoja la cierra, menos mientras se guarda.
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) dismiss();
      }}
    >
      <div data-unsaved={step === "review" || step === "saving" || undefined} className={sheet.content}>
        <div className={sheet.head}>
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className={sheet.title} aria-live="polite">
            {step === "review"
              ? t.batch.title(chosen.length)
              : step === "saving"
                ? t.batch.saving(Math.min(saved + failed.length + 1, chosen.length), chosen.length)
                : step === "problem"
                  ? t.batch.partial(saved)
                  : t.batch.done}
          </h2>
          {busy ? null : (
            <button type="button" className={sheet.close} aria-label={t.close} onClick={dismiss}>
              <Icon name="x" />
            </button>
          )}
        </div>

        {step === "review" ? (
          items.length > max ? (
            <p className={sheet.full}>
              {label ? t.batch.overEvent(items.length, max, label) : t.batch.over(items.length, max)}
            </p>
          ) : (
            <p className={sheet.text}>{t.batch.hint}</p>
          )
        ) : step === "problem" ? (
          <p role="alert" className={styles.problem}>
            {t.batch.problem(failed.length, [...new Set(failed.map((item) => item.message))].join(" "))}
          </p>
        ) : (
          <progress className={styles.progress} aria-label={t.batch.progress} value={saved + failed.length} max={chosen.length} />
        )}

        <ul role="list" className={sheet.grid}>
          {items.map((item, index) => {
            if (step !== "review" && !item.chosen) return null;
            const day = item.takenOn && formatRecordDate(item.takenOn, "day", "short");
            const picture = item.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.preview} alt="" />
            ) : item.ready ? (
              <Icon name="image" />
            ) : null;
            return (
              <li key={index} className={sheet.item}>
                {step === "review" ? (
                  <button
                    type="button"
                    className={`${sheet.option} ${styles.option}`}
                    aria-label={t.batch.photo(index + 1, day)}
                    aria-pressed={item.chosen}
                    // Con todos los lugares ocupados, primero hay que dejar otra fuera.
                    aria-disabled={(!item.chosen && chosen.length >= max) || undefined}
                    onClick={() => {
                      if (item.chosen || chosen.length < max) patch(index, { chosen: !item.chosen });
                    }}
                  >
                    {picture}
                  </button>
                ) : (
                  <span className={`${sheet.option} ${styles.option}`} data-status={item.status}>
                    {picture}
                  </span>
                )}
                {step === "review" ? (
                  <span className={sheet.day}>{!item.chosen ? t.batch.out : item.ready ? (day ?? t.batch.noDate) : "…"}</span>
                ) : item.status === "saved" ? (
                  <span className={`${sheet.mark} ${styles.mark}`}>
                    <Icon name="check" size="sm" />
                    {t.batch.saved}
                  </span>
                ) : item.status === "failed" ? (
                  <span className={`${sheet.mark} ${styles.mark}`} data-tone="danger">
                    <Icon name="x" size="sm" />
                    {t.batch.failed}
                  </span>
                ) : (
                  <span className={sheet.day}>{item.status === "sending" ? t.batch.sending : t.batch.waiting}</span>
                )}
              </li>
            );
          })}
        </ul>

        <div className={styles.footer}>
          {step === "review" ? (
            // Espera a que se lean las fechas para no guardarlas sin la suya.
            <Button block disabled={chosen.length === 0 || chosen.some((item) => !item.ready)} onClick={() => void save()}>
              {t.batch.save(chosen.length)}
            </Button>
          ) : step === "saving" ? (
            <Button
              block
              variant="ghost"
              disabled={stopping}
              onClick={() => {
                stopRef.current = true;
                setStopping(true);
              }}
            >
              {stopping ? t.batch.stopping : t.batch.stop}
            </Button>
          ) : step === "problem" ? (
            <>
              <Button block onClick={() => void save()}>
                {t.batch.retry}
              </Button>
              <Button block variant="ghost" onClick={leave}>
                {t.batch.skip(failed.length)}
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}

function milestoneLabelOf(slug: string | null): string | null {
  const milestone = parseMilestone(slug);
  return milestone && milestoneLabel(milestone);
}
