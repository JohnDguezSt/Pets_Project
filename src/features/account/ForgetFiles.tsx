"use client";

import { useEffect } from "react";

/** Tras eliminar la cuenta, sus fotos tampoco se quedan guardadas en este navegador. */
export function ForgetFiles() {
  useEffect(() => {
    void fetch("/cuenta-eliminada/limpiar", { cache: "no-store" }).catch(() => undefined);
  }, []);
  return null;
}
