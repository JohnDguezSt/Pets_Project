"use client";

import { createContext, use } from "react";
import type { PickTarget } from "./PhotoPicker";

/** Una foto con sus textos ya listos. */
export type PhotoView = {
  id: string;
  large: string;
  thumbnail: string;
  /** Completa, sin recortar. */
  full: string;
  /** «3 años», «5 meses» o su fecha. */
  title: string;
  /** Su fecha («22 dic 2026») si el título es un festejo; si no, null. */
  detail: string | null;
  /** Festejo al que pertenece («birthday-3»), o null. */
  milestone: string | null;
  /** Es la portada de su festejo. */
  cover: boolean;
  /** «22 dic 2026», o «Diciembre de 2026». */
  date: string;
  /** La misma fecha, AAAA-MM-DD. */
  iso: string;
  /** false: no traía fecha y se usa el día en que se subió. */
  ownDate: boolean;
  /** Edad que tenía ese día, o null si no se sabe. */
  age: string | null;
  alt: string;
};

export type GalleryValue = {
  animalId: string;
  name: string;
  canEdit: boolean;
  photos: PhotoView[];
  shown: number;
  mainId: string | null;
  /** La que se acaba de elegir como principal, para confirmarlo. */
  chosenId: string | null;
  setShown: (index: number) => void;
  go: (index: number) => void;
  /** Abre una foto en grande. */
  view: (id: string) => void;
  /** Abre las fotos de un festejo. */
  pick: (target: PickTarget) => void;
  /** Varias a la vez, para la galería o para un festejo («birthday-2»). */
  addMany: (files: File[], milestone: string | null) => void;
  /** Las que se acaban de agregar: llevan «Nueva». */
  added: ReadonlySet<string>;
  showAdded: (ids: string[]) => void;
  /** Aviso breve; vive aquí porque la hoja desde la que se agrega se cierra. */
  notify: (content: string) => void;
  setTrack: (element: HTMLDivElement | null) => void;
  choose: (id: string) => void;
  choosing: boolean;
  failed: boolean;
};

export const GalleryContext = createContext<GalleryValue | null>(null);

export function useGallery(): GalleryValue {
  const value = use(GalleryContext);
  if (!value) throw new Error("Falta <GalleryProvider>");
  return value;
}
