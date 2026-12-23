"use client";

import { type ReactNode, startTransition, useCallback, useEffect, useState } from "react";
import { NoticeMotion } from "../Motion/Motion";
import styles from "./Toast.module.css";

const TOAST_MS = 6000;

type ToastItem = { id: number; content: ReactNode };

/** Aviso breve vigente y cómo mostrar otro; se quita solo a los 6 segundos. */
export function useToast() {
  const [toast, setToast] = useState<ToastItem | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => startTransition(() => setToast(null)), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = useCallback(
    (content: ReactNode) => startTransition(() => setToast({ id: Date.now(), content })),
    [],
  );
  return { toast, notify };
}

/** Lugar del aviso: abajo al centro, sobre la barra inferior en móvil. Se anuncia sin mover el foco. */
export function ToastArea({ toast }: { toast: ToastItem | null }) {
  return (
    <div className={styles.area} aria-live="polite">
      {toast ? (
        <NoticeMotion key={toast.id}>
          <div className={styles.toast}>{toast.content}</div>
        </NoticeMotion>
      ) : null}
    </div>
  );
}
