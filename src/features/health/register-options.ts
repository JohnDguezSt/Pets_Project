import type { IconName } from "@/design-system/icons";

type Option = {
  path: string;
  kind: "visit" | "vaccine" | "parasite" | "treatment" | "weight" | "food" | "routine" | "diary" | "document";
  icon: IconName;
};

/** Abre la ventana del diario. */
export const DIARY_PATH = "diario?anotar=1";

/** Abre la ventana de su plato, en «Día a día». */
export const FOOD_PATH = "comida";

/** Abre la ventana para agregar una rutina, en «Día a día». */
export const ROUTINE_PATH = "rutina";

/** Lo que se puede registrar; también lo usan las «Acciones rápidas» de Inicio. */
export const registerOptions: readonly Option[] = [
  { path: "registrar/cita", kind: "visit", icon: "calendarPlus" },
  { path: "registrar/vacuna", kind: "vaccine", icon: "syringe" },
  { path: "registrar/desparasitar", kind: "parasite", icon: "shieldCheck" },
  { path: "registrar/tratamiento", kind: "treatment", icon: "pill" },
  { path: "registrar/peso", kind: "weight", icon: "weight" },
  { path: FOOD_PATH, kind: "food", icon: "bowlFood" },
  { path: ROUTINE_PATH, kind: "routine", icon: "repeat" },
  { path: DIARY_PATH, kind: "diary", icon: "notebook" },
  { path: "documentos/nuevo", kind: "document", icon: "fileText" },
];
