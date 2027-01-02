import { parseCivilDate } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import type { FarewellFormState, FarewellPrecision, FarewellValues } from "./form-state";

const t = getMessages().farewell;
const PRECISIONS: readonly FarewellPrecision[] = ["day", "month", "year", "none"];

/** Lee la fecha (y las palabras) como llegaron; `prefix` es el del grupo de campos. */
export function readDateForm(formData: FormData, prefix = ""): FarewellValues {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    precision: PRECISIONS.find((value) => value === formData.get(`${prefix}precision`)) ?? "none",
    day: text(`${prefix}day`),
    month: text(`${prefix}month`),
    year: text(`${prefix}year`),
    words: text("words"),
  };
}

/** Los formularios envían \r\n; ningún otro carácter de control se guarda. */
export const cleanWords = (words = "") => words.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n]/gu, "").trim();

export type ParsedDate = { iso: string | null; errors: FarewellFormState["fieldErrors"] };

/** Una fecha sin llenar vale: todo es opcional. A medias, se dice qué falta. */
export function parseDate({ precision, day, month, year }: FarewellValues, todayIso: string): ParsedDate {
  const valid = (iso: string, field: "date" | "year"): ParsedDate =>
    parseCivilDate(iso) && iso >= "1900-01-01" && iso <= todayIso
      ? { iso, errors: {} }
      : { iso: null, errors: { [field]: t.form.dateInvalid } };
  if (precision === "day") return day ? valid(day, "date") : { iso: null, errors: {} };
  if (precision === "none" || (!year && !month)) return { iso: null, errors: {} };
  if (!/^\d{4}$/.test(year ?? "")) return { iso: null, errors: { year: t.form.monthNeedsYear } };
  if (precision === "year") return valid(`${year}-01-01`, "year");
  if (!/^([1-9]|1[0-2])$/.test(month ?? "")) return { iso: null, errors: { month: t.form.monthMissing } };
  return valid(`${year}-${month!.padStart(2, "0")}-01`, "year");
}

/** Una fecha guardada, como la pide `DateFields`; `missing`: lo que se ofrece si no hay. */
export const dateValues = (iso: string | null, precision: FarewellPrecision | null, missing: FarewellPrecision): FarewellValues => ({
  precision: iso && precision ? precision : missing,
  day: iso && precision === "day" ? iso : undefined,
  month: iso && precision === "month" ? String(Number(iso.slice(5, 7))) : undefined,
  year: iso && precision !== "day" ? iso.slice(0, 4) : undefined,
});
