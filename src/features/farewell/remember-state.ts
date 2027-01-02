import type { AnimalField, AnimalFormValues } from "@/features/animals/form-state";
import type { FarewellFormState, FarewellValues } from "./form-state";

/** Los datos de quien falleció: al guardar su recuerdo y al corregirlos. */
export type MemoryFormState = {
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
  /** Otra mascota suya con el mismo microchip: se avisa una vez. */
  repeatedMicrochip?: string;
  /** Cambia en cada envío: el formulario se vuelve a montar con lo que se escribió. */
  attempt: number;
};
