"use client";

import { useEffect } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";

/** Aviso de lo que se acaba de hacer en la pantalla anterior. Quita su dato de la dirección para no repetirlo. */
export function ArrivalToast({ message }: { message: string | null }) {
  const { toast, notify } = useToast();
  useEffect(() => {
    if (!message) return;
    notify(message);
    window.history.replaceState(null, "", window.location.pathname);
  }, [message, notify]);
  return <ToastArea toast={toast} />;
}
