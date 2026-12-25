"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { Icon } from "@/design-system/icons";
import styles from "@/features/health/RegisterMenu.module.css";
import { getMessages } from "@/i18n";

/**
 * Ventana de los documentos: sube desde abajo en el teléfono y va al centro en
 * escritorio, como «Registrar». Es un `<dialog>` modal: el navegador atrapa el
 * foco y Esc la cierra.
 */
export function Sheet({
  open,
  title,
  lead,
  onClose,
  locked = false,
  wide = false,
  children,
}: {
  open: boolean;
  title: string;
  /** Icono antes del título. */
  lead?: ReactNode;
  onClose: () => void;
  /** Mientras algo se guarda no se puede cerrar. */
  locked?: boolean;
  /** Ventana ancha en escritorio (p. ej. para encuadrar una foto); «md», un poco menos. */
  wide?: boolean | "md";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Next conserva las pantallas que se ocultan: no debe quedar abierta en una de ellas.
  useEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      data-wide={wide || undefined}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (locked && event.target === event.currentTarget) event.preventDefault();
      }}
      // React también avisa aquí cuando se cierra una ventana abierta desde esta.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      // Tocar fuera de la hoja (el fondo) la cierra. Un enlace también, antes de salir: si no,
      // al volver a esta pantalla (que Next conserva) podría reabrirse.
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a")) onClose();
        if (event.target === event.currentTarget && !locked) ref.current?.close();
      }}
    >
      <div className={styles.content}>
        <span className={styles.grab} aria-hidden="true" />
        <div className={styles.head}>
          {lead}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} aria-label={getMessages().health.close} disabled={locked} onClick={() => ref.current?.close()}>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
