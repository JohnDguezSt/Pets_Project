import type { IconName } from "@/design-system/icons";
import type { AnimalField, AnimalFormValues } from "@/features/animals/form-state";
import type { FarewellFormState, FarewellValues } from "./form-state";

/** Pasos de «Guardar su recuerdo»; la foto (el 4) va en su pantalla, con la mascota ya guardada. */
export const REMEMBER_ICONS: readonly IconName[] = ["pawPrint", "calendar", "heart", "camera"];

export type RememberFormState = {
  status: "idle" | "error";
  message?: string;
  errors: {
    kind?: Partial<Record<AnimalField, string>>;
    birth?: FarewellFormState["fieldErrors"];
    death?: FarewellFormState["fieldErrors"];
  };
  kind: AnimalFormValues;
  birth: FarewellValues;
  /** Cuándo falleció y las palabras. */
  death: FarewellValues;
  /** Cambia en cada envío: el formulario se vuelve a montar con lo que se escribió. */
  attempt: number;
};
