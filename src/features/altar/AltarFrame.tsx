"use client";

import { useEffect, useState } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./Altar.module.css";

/** Cada cuánto cambia la foto. */
const TURN_MS = 6000;

/**
 * Sus fotos en el marco (maqueta de ajustes): empieza con la principal y las
 * va cambiando con un fundido. Tocar el marco las detiene o las sigue.
 */
export function AltarFrame({ photos }: { photos: readonly string[] }) {
  const t = getMessages().altar;
  const [turn, setTurn] = useState(0);
  const [paused, setPaused] = useState(false);
  const { toast, notify } = useToast();
  const many = photos.length > 1;

  useEffect(() => {
    if (!many || paused) return;
    const timer = setInterval(() => setTurn((current) => current + 1), TURN_MS);
    return () => clearInterval(timer);
  }, [many, paused]);

  if (photos.length === 0) return null;
  const current = turn % photos.length;
  // Solo la que se ve, la que se va y la que sigue: no se descarga toda la galería.
  const near = new Set([current, (current + 1) % photos.length, ...(turn > 0 ? [(turn - 1) % photos.length] : [])]);
  return (
    <>
      <span className={styles.frame}>
        {photos.map((url, index) =>
          near.has(index) ? (
            // La foto ya viene en su tamaño y con caché propia (/fotos).
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url} src={url} alt="" data-shown={index === current || undefined} />
          ) : null,
        )}
      </span>
      {many ? (
        <button
          type="button"
          className={styles.frameButton}
          aria-label={paused ? t.playPhotos : t.pausePhotos}
          onClick={() => {
            setPaused(!paused);
            notify(paused ? t.photosPlaying : t.photosPaused);
          }}
        />
      ) : null}
      <ToastArea toast={toast} />
    </>
  );
}
