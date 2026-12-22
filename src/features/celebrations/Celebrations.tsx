"use client";

import { type ChangeEvent, type CSSProperties, useEffect, useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Button, ButtonLink, Checkbox } from "@/design-system/primitives";
import { centeredCrop } from "@/features/animals/crop";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { saveCelebrationPhoto } from "@/features/animals/photo-actions";
import { readTakenOn } from "@/features/animals/photo-date";
import { type EditablePhoto, openPhoto, prepareUpload } from "@/features/animals/reduce-photo";
import { getMessages } from "@/i18n";
import { throwConfetti } from "./confetti";
import type { CelebrationItem } from "./model";
import styles from "./Celebrations.module.css";

const ACCEPT = "image/jpeg,image/png,image/webp";
/** Espera a que la pantalla de atrás termine de entrar. */
const OPEN_DELAY = 350;
/** Lo que tarda en irse un paso antes de que entre el siguiente (--motion-step-out). */
const STEP_OUT = 160;

/** Sello festoneado: 12 ondas alrededor de un círculo. */
const SEAL_PATH = `${Array.from({ length: 121 }, (_, index) => {
  const angle = (index * 3 * Math.PI) / 180;
  const radius = 45 + 3.4 * Math.cos(angle * 12);
  return `${index ? "L" : "M"}${(50 + radius * Math.cos(angle)).toFixed(1)} ${(50 + radius * Math.sin(angle)).toFixed(1)}`;
}).join("")}Z`;
const STAR_PATH = "M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z";
/** Destellos alrededor de la foto: x, y, tamaño (% de la foto) y retraso (fracción de su ciclo). */
const STARS = [
  [-24, 2, 13, 0],
  [108, -8, 17, 0.2],
  [-13, 88, 10, 0.47],
  [118, 46, 9, 0.65],
  [48, -20, 11, 0.35],
  [-30, 48, 8, 0.82],
  [86, -20, 7, 0.12],
  [70, 108, 8, 0.59],
] as const;

const seenKey = (key: string) => `festejo:${key}`;

/** Cada festejo se abre solo una vez por dispositivo. Sin almacenamiento, no se abre solo. */
function wasSeen(key: string): boolean {
  try {
    return localStorage.getItem(seenKey(key)) !== null;
  } catch {
    return true;
  }
}

function markSeen(key: string) {
  try {
    localStorage.setItem(seenKey(key), "1");
  } catch {
    // Sin almacenamiento: la tarjeta de Inicio sigue disponible.
  }
}

type Step = "party" | "keep" | "saved";

/**
 * Celebración de cumpleaños, de cada mes o de aniversario (maqueta aprobada):
 * pantalla completa de tinta con la foto al centro, confeti y destellos, y la
 * opción de tomar una foto que se guarda en su galería. Se abre sola la
 * primera vez que se entra ese día; con `cards` queda además la tarjeta de
 * Inicio para volver a verla.
 */
export function Celebrations({
  items,
  cards = false,
  className,
}: {
  items: CelebrationItem[];
  /** Muestra las tarjetas (Inicio). */
  cards?: boolean;
  className?: string;
}) {
  const t = getMessages().celebrations;
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  /** Día que traía la foto elegida. */
  const takenOn = useRef<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Copia propia de la fila: guardar la foto actualiza `items`, pero la celebración sigue hasta cerrarla.
  const [queue, setQueue] = useState<CelebrationItem[]>([]);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<Step>("party");
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [photo, setPhoto] = useState<EditablePhoto | null>(null);
  const [asMain, setAsMain] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, startOpening] = useTransition();
  const [saving, startSaving] = useTransition();

  const item = queue[index];
  const next = queue[index + 1];

  const begin = (celebrations: CelebrationItem[]) => {
    setQueue(celebrations);
    setIndex(0);
    resetStep();
    setOpen(true);
  };

  const resetStep = () => {
    setStep("party");
    setPhoto(null);
    setAsMain(false);
    setSavedId(null);
    setError(null);
    setLeaving(false);
  };

  // Se abre sola: solo el día (o mes) del festejo, si aún no tiene foto ni se vio en este dispositivo.
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (dialogRef.current?.open) return;
      const pending = items.filter((entry) => entry.opensAlone && !entry.done && !wasSeen(entry.key));
      if (pending.length > 0) begin(pending);
    }, OPEN_DELAY);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `begin` solo usa funciones de estado.
  }, [items]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  // Al ocultarse la página (Next la conserva), no queda nada abierto ni en marcha.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      clearTimeout(timer.current);
      dialog?.close();
    };
  }, []);

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  // Cada paso lleva el foco a su título, para que se anuncie.
  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open, index, step]);

  useEffect(() => {
    if (open && item) markSeen(item.key);
  }, [open, item]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!open || !item || !canvas || step === "keep") return;
    return throwConfetti(canvas, item.careGroup, item.light || step === "saved");
  }, [open, item, step]);

  /** Desvanece el paso actual y luego muestra el siguiente. */
  const swap = (change: () => void) => {
    setLeaving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      change();
      setLeaving(false);
    }, STEP_OUT);
  };

  const close = () => dialogRef.current?.close();
  const advance = () => {
    if (!next) return close();
    swap(() => {
      resetStep();
      setIndex(index + 1);
    });
  };

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setError(null);
    startOpening(async () => {
      const [opened, day] = await Promise.all([openPhoto(file), readTakenOn(file)]);
      takenOn.current = day;
      if (!opened) {
        setError(t.notReadable);
        return;
      }
      setPhoto(opened);
      setStep("keep");
    });
  };

  const save = () => {
    if (!item || !photo) return;
    setError(null);
    startSaving(async () => {
      const prepared = await prepareUpload(photo, centeredCrop(photo));
      if (!prepared) {
        setError(t.saveFailed);
        return;
      }
      const formData = new FormData();
      formData.set("photo", prepared.blob, "foto.jpg");
      formData.set("crop", prepared.crop);
      if (takenOn.current) formData.set("takenOn", takenOn.current);
      if (asMain) formData.set("main", "1");
      try {
        const result = await saveCelebrationPhoto(item.animalId, item.slug, formData);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setSavedId(result.photoId);
        swap(() => setStep("saved"));
      } catch {
        setError(t.saveFailed);
      }
    });
  };

  const leaveLabel = next ? t.continueWith(next.name) : null;
  const shown = cards ? items.filter((entry) => !entry.done) : [];

  return (
    <>
      {shown.length > 0 ? (
        <ul role="list" className={className ? `${styles.cards} enterList ${className}` : `${styles.cards} enterList`}>
          {shown.map((entry) => (
            <li key={entry.key} className={styles.card}>
              <PetPhoto id={entry.animalId} name={entry.name} url={entry.photoUrl} className={styles.cardPhoto} />
              <div className={styles.cardText}>
                <h2 className={styles.cardTitle}>{entry.cardTitle}</h2>
                <p>{entry.cardText}</p>
              </div>
              <Button className={styles.cardButton} aria-label={t.celebrateName(entry.name)} onClick={() => begin([entry])}>
                <Icon name="cake" />
                {t.celebrate}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <dialog
        ref={dialogRef}
        className={`${styles.party} toneInk`}
        aria-labelledby={`${uid}title`}
        onClose={() => setOpen(false)}
      >
        {item ? (
          <>
            <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
            {queue.length > 1 ? <span className={styles.pill}>{t.position(index + 1, queue.length)}</span> : null}
            <div key={`${item.key}-${step}`} className={styles.stage} data-leaving={leaving || undefined}>
              <div className={styles.hero}>
                <span className={styles.blobAmber} aria-hidden="true" />
                <span className={styles.blobTeal} aria-hidden="true" />
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- foto local, aún sin subir.
                  <img src={photo.url} alt={t.newPhotoAlt(item.name)} className={styles.photo} />
                ) : (
                  <PetPhoto
                    id={item.animalId}
                    name={item.name}
                    url={item.photoUrl}
                    alt={getMessages().animalProfile.photoAlt(item.name)}
                    className={styles.photo}
                  />
                )}
                {step === "party" ? (
                  <span className={styles.seal} aria-hidden="true">
                    <svg viewBox="0 0 100 100">
                      <path d={SEAL_PATH} />
                    </svg>
                    <span className={styles.sealText}>
                      {item.number}
                      <small>{item.unit}</small>
                    </span>
                  </span>
                ) : null}
                {step === "saved" ? (
                  <span className={styles.badge}>
                    <Icon name="check" />
                    {t.savedBadge(item.label)}
                  </span>
                ) : null}
                {STARS.map(([x, y, size, delay]) => (
                  <svg
                    key={`${x}-${y}`}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className={styles.star}
                    style={{ "--star-x": `${x}%`, "--star-y": `${y}%`, "--star-size": `${size}%`, "--star-delay": delay } as CSSProperties}
                  >
                    <path d={STAR_PATH} />
                  </svg>
                ))}
              </div>

              <div className={styles.say}>
                <h2
                  id={`${uid}title`}
                  ref={titleRef}
                  tabIndex={-1}
                  className={styles.title}
                  data-long={(step === "party" && item.name.length > 18) || undefined}
                >
                  {step === "party" ? item.title : step === "keep" ? t.keepTitle : t.savedTitle}
                </h2>
                {step === "keep" ? (
                  <Checkbox
                    id={`${uid}main`}
                    label={t.useAsMain}
                    checked={asMain}
                    disabled={saving}
                    onChange={(event) => setAsMain(event.currentTarget.checked)}
                  />
                ) : (
                  <p className={styles.text}>{step === "party" ? item.text : t.savedText(item.name)}</p>
                )}
                {error ? (
                  <p role="alert" className={styles.error}>
                    <Icon name="danger" size="sm" />
                    {error}
                  </p>
                ) : null}
              </div>

              <div className={styles.actions}>
                {step === "party" ? (
                  <>
                    {/* Teléfono y tableta: abre la cámara, o las fotos. Escritorio: un solo botón. */}
                    <Button
                      className={styles.compactOnly}
                      loading={opening}
                      loadingLabel={t.opening}
                      onClick={() => cameraRef.current?.click()}
                    >
                      <Icon name="camera" />
                      {t.takePhoto}
                    </Button>
                    <Button
                      className={styles.wideOnly}
                      loading={opening}
                      loadingLabel={t.opening}
                      onClick={() => filesRef.current?.click()}
                    >
                      <Icon name="camera" />
                      {t.takeOrUpload}
                    </Button>
                    <Button
                      variant="secondary"
                      className={styles.compactOnly}
                      disabled={opening}
                      onClick={() => filesRef.current?.click()}
                    >
                      <Icon name="images" />
                      {t.choosePhoto}
                    </Button>
                    <Button variant="ghost" className={styles.leave} onClick={advance}>
                      {leaveLabel ?? t.notNow}
                    </Button>
                  </>
                ) : step === "keep" ? (
                  <>
                    <Button loading={saving} loadingLabel={t.saving} onClick={save}>
                      <Icon name="images" />
                      {t.save}
                    </Button>
                    <Button variant="secondary" disabled={saving} onClick={() => swap(resetStep)}>
                      <Icon name="rotateCcw" />
                      {t.retake}
                    </Button>
                  </>
                ) : (
                  <>
                    <ButtonLink href={`/mis-mascotas/${item.animalId}?vista=fotos&foto=${savedId}`} onClick={close}>
                      <Icon name="images" />
                      {t.seeGallery}
                    </ButtonLink>
                    <Button variant="secondary" className={styles.wideOnly} onClick={advance}>
                      {leaveLabel ?? t.done}
                    </Button>
                    <Button variant="ghost" className={`${styles.leave} ${styles.compactOnly}`} onClick={advance}>
                      {leaveLabel ?? t.done}
                    </Button>
                  </>
                )}
              </div>
            </div>
            {step === "keep" ? <span key={photo?.url} className={styles.flash} aria-hidden="true" /> : null}
            <input ref={cameraRef} type="file" hidden accept={ACCEPT} capture="environment" data-testid="celebration-camera" onChange={onFile} />
            <input ref={filesRef} type="file" hidden accept={ACCEPT} data-testid="celebration-files" onChange={onFile} />
          </>
        ) : null}
      </dialog>
    </>
  );
}
