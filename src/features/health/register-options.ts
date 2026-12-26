import type { IconName } from "@/design-system/icons";

type Option = {
  path: string;
  kind: "visit" | "vaccine" | "treatment" | "weight" | "note" | "document";
  icon: IconName;
};

/** Lo que se puede registrar; también lo usan las «Acciones rápidas» de Inicio. */
export const registerOptions: readonly Option[] = [
  { path: "registrar/cita", kind: "visit", icon: "calendarPlus" },
  { path: "registrar/vacuna", kind: "vaccine", icon: "syringe" },
  { path: "registrar/tratamiento", kind: "treatment", icon: "pill" },
  { path: "registrar/peso", kind: "weight", icon: "weight" },
  { path: "registrar/nota", kind: "note", icon: "stickyNote" },
  { path: "documentos/nuevo", kind: "document", icon: "fileText" },
];
