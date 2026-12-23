"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser, requireUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";
import { type ActionError, type FarewellFormState, type FarewellPrecision, type FarewellValues, WORDS_MAX } from "./form-state";

const t = getMessages().farewell;
const PRECISIONS: readonly FarewellPrecision[] = ["day", "month", "year", "none"];

function readForm(formData: FormData): FarewellValues {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    precision: PRECISIONS.find((value) => value === formData.get("precision")) ?? "none",
    day: text("day"),
    month: text("month"),
    year: text("year"),
    words: text("words"),
  };
}

type ParsedDate = { iso: string | null; errors: FarewellFormState["fieldErrors"] };

/** Una fecha sin llenar vale: todo es opcional. A medias, se dice qué falta. */
function parseDate({ precision, day, month, year }: FarewellValues, todayIso: string): ParsedDate {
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

/** «Despedir a…»: guarda la fecha y las palabras (o las corrige) y abre su recuerdo. */
export async function farewell(animalId: string, prev: FarewellFormState, formData: FormData): Promise<FarewellFormState> {
  const user = await requireUser(`/mis-mascotas/${animalId}/despedir`);
  const values = readForm(formData);
  const fail = (state: Pick<FarewellFormState, "message" | "fieldErrors">): FarewellFormState => ({
    status: "error",
    values,
    attempt: prev.attempt + 1,
    ...state,
  });

  const date = parseDate(values, toIsoDate(todayIn(await getMyTimeZone(user.id))));
  // Los formularios envían \r\n; ningún otro carácter de control se guarda.
  const words = (values.words ?? "").replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n]/gu, "").trim();
  const fieldErrors = { ...date.errors };
  if ([...words].length > WORDS_MAX) fieldErrors.words = t.form.wordsTooLong;
  if (Object.keys(fieldErrors).length > 0) return fail({ message: getMessages().health.validation.formTitle, fieldErrors });

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("farewell_animal", {
    p_animal_id: animalId,
    p_deceased_on: date.iso ?? undefined,
    p_deceased_precision: date.iso && values.precision !== "none" ? values.precision : undefined,
    p_words: words || undefined,
  });
  if (error?.code === "22008") {
    return fail({
      message: getMessages().health.validation.formTitle,
      fieldErrors: { [values.precision === "day" ? "date" : "year"]: t.form.dateInvalid },
    });
  }
  if (error) return fail({ message: t.failed });
  revalidatePath("/", "layout");
  redirect(`/mis-mascotas/${encodeURIComponent(animalId)}`);
}

async function change(name: "archive_animal" | "restore_animal", animalId: string): Promise<ActionError> {
  if (!(await getCurrentUser())) return t.failed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc(name, { p_animal_id: animalId });
  if (error) return t.failed;
  revalidatePath("/", "layout");
  return null;
}

/** «Ya no vive conmigo»: sale de la lista y se conserva todo. */
export async function archiveAnimal(animalId: string): Promise<ActionError> {
  return change("archive_animal", animalId);
}

/** Deshace la despedida o el archivo. */
export async function restoreAnimal(animalId: string): Promise<ActionError> {
  return change("restore_animal", animalId);
}
