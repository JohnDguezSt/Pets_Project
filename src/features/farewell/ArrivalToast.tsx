"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";

/**
 * Aviso de lo que se acaba de hacer: flota unos segundos y se va solo. Llega como un dato de la
 * dirección (`?aviso=peso`) y lo quita al mostrarlo, para no repetirse al recargar ni al volver.
 */
export function ArrivalToast({
  message,
  param = "aviso",
  value,
}: {
  message: string | null | undefined;
  /** El dato de la dirección que lo trae, y lo que decía cuando se armó `message`. */
  param?: string;
  value: string | string[] | undefined;
}) {
  const { toast, notify } = useToast();
  // Next conserva las pantallas: el mismo aviso puede llegar dos veces, y al volver ya no debe salir.
  const arrived = useSearchParams().get(param) === value;
  useEffect(() => {
    if (!message || !arrived) return;
    notify(message);
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
  }, [message, arrived, param, notify]);
  return <ToastArea toast={toast} />;
}
