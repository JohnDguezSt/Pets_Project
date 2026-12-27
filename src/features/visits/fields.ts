import { z } from "zod";
import { getMessages } from "@/i18n";

/** Un renglón de texto: sin espacios de más ni caracteres raros. */
export const line = (max: number) => {
  const t = getMessages().visits.errors;
  return z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().max(max, t.tooLong(max)).regex(/^\P{Cc}*$/u, t.invalidText));
};
