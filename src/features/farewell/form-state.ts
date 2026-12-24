import type { DatePrecision } from "@/domain/animals/age";

/** Mismo límite que la base (animals_farewell_words_valid). */
export const WORDS_MAX = 280;

export type FarewellPrecision = DatePrecision | "none";

export type FarewellValues = {
  precision: FarewellPrecision;
  day?: string;
  month?: string;
  year?: string;
  words?: string;
};

export type FarewellField = "date" | "month" | "year" | "words";

export type FarewellFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<FarewellField, string>>;
  values: FarewellValues;
  /** Cambia en cada envío: el formulario se vuelve a montar con lo que se escribió. */
  attempt: number;
};

/** Acción de un solo botón: null si salió bien, o el mensaje de error. */
export type ActionError = string | null;
