"use client";

import { type ReactNode, startTransition, useCallback, useEffect, useState } from "react";
import { NoticeMotion } from "../Motion/Motion";
import styles from "./Toast.module.css";

const TOAST_MS = 6000;

type ToastItem = { id: number; content: ReactNode };

/** Quita el aviso que está a la vista. Todos salen en el mismo lugar: uno viejo encima taparía el «Deshacer» del nuevo. */
let hideShown: (() => void) | null = null;

/** Aviso breve vigente y cómo mostrar otro; se quita solo a los 6 segundos o al llegar otro, de cualquier parte de la pantalla. */
export function useToast() {
  const [toast, setToast] = useState<ToastItem | null>(null);

  useEffect(() => {
    if (!toast) return;
    // Solo se quita a sí mismo: otro puede estar por salir, y se perdería con su «Deshacer».
    const timer = setTimeout(() => startTransition(() => setToast((shown) => (shown === toast ? null : shown))), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const hide = useCallback(() => setToast(null), []);
  const notify = useCallback(
    (content: ReactNode) =>
      startTransition(() => {
        if (hideShown !== hide) hideShown?.();
        hideShown = hide;
        setToast({ id: Date.now(), content });
      }),
    [hide],
  );
  return { toast, notify };
}

/** Lugar del aviso: abajo al centro, sobre la barra inferior en móvil. Se anuncia sin mover el foco. */
export function ToastArea({ toast }: { toast: ToastItem | null }) {
  return (
    <div className={styles.area} aria-live="polite">
      {toast ? (
        <NoticeMotion key={toast.id}>
          <div className={styles.toast} data-toast="">{toast.content}</div>
        </NoticeMotion>
      ) : null}
    </div>
  );
}
