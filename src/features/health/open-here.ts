"use client";

import type { MouseEvent } from "react";
import type { DocumentKind } from "@/domain/documents/documents";
import { openDiaryHere } from "@/features/diary/DiaryWindow";
import { openPlateHere } from "@/features/feeding/PlateWindow";
import { openRoutineHere } from "@/features/routines/RoutineWindow";
import { type HealthKind, kindBySlug } from "./form-state";
import { DIARY_PATH, FOOD_PATH, ROUTINE_PATH } from "./register-options";

/** Lo que se llena en la ventana de registro; `null`: primero se elige qué. */
export type Tab = HealthKind | "document" | "visit" | "treatment";
export type OpenRegister = (tab: Tab | null, documentKind?: DocumentKind) => boolean;

/** La ventana de la pantalla visible, para el menú flotante, que vive fuera de ella. */
let shown: { animalId: string; open: OpenRegister } | null = null;

/** Mientras esa pantalla está a la vista, sus enlaces abren la ventana. */
export function offerHere(animalId: string, open: OpenRegister) {
  const mine = { animalId, open };
  shown = mine;
  return () => {
    if (shown === mine) shown = null;
  };
}

/** Qué se registra en una ruta de la mascota; null si es otra página. */
export function tabOf(path: string): Tab | null {
  if (path === "documentos/nuevo") return "document";
  if (path === "registrar/cita") return "visit";
  if (path === "registrar/tratamiento") return "treatment";
  const slug = path.replace(/^registrar\//, "");
  return slug !== path && slug in kindBySlug ? kindBySlug[slug as keyof typeof kindBySlug] : null;
}

/** Con Ctrl, Mayús o el botón central, un enlace abre su página como siempre. */
export const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** El diario, su plato y sus rutinas tienen su propia ventana. */
export const ownWindows: Record<string, (animalId: string) => boolean> = { [DIARY_PATH]: openDiaryHere, [FOOD_PATH]: openPlateHere, [ROUTINE_PATH]: openRoutineHere };

/** Un enlace de fuera de la pantalla: si ahí está la ventana de esa mascota, la abre en lugar de cambiar de página. */
export function openHere(event: MouseEvent, animalId: string, path: string) {
  const own = ownWindows[path];
  if (own) {
    if (isPlainClick(event) && own(animalId)) event.preventDefault();
    return;
  }
  const tab = tabOf(path);
  if (tab && shown?.animalId === animalId && isPlainClick(event) && shown.open(tab)) event.preventDefault();
}
