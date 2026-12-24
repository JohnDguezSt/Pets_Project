"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser, requireUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";
import { animalSchema, readAnimalForm } from "@/features/animals/schemas";
import { saveFormPhoto } from "@/features/animals/store-photo";
import { type ActionError, type FarewellFormState, type FarewellPrecision, WORDS_MAX } from "./form-state";
import { cleanWords, type ParsedDate, parseDate, readDateForm } from "./form-values";
import type { RememberFormState } from "./remember-state";

const t = getMessages().farewell;

/** «Despedir a…»: guarda la fecha y las palabras (o las corrige) y abre su recuerdo. */
export async function farewell(animalId: string, prev: FarewellFormState, formData: FormData): Promise<FarewellFormState> {
  const user = await requireUser(`/mis-mascotas/${animalId}/despedir`);
  const values = readDateForm(formData);
  const fail = (state: Pick<FarewellFormState, "message" | "fieldErrors">): FarewellFormState => ({
    status: "error",
    values,
    attempt: prev.attempt + 1,
    ...state,
  });

  const date = parseDate(values, toIsoDate(todayIn(await getMyTimeZone(user.id))));
  const words = cleanWords(values.words);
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

/** Una fecha no es anterior a otra, hasta donde las dos se saben (igual que la base). */
function isBefore(date: ParsedDate, precision: FarewellPrecision, other: ParsedDate, otherPrecision: FarewellPrecision): boolean {
  if (!date.iso || !other.iso) return false;
  const known = { day: 10, month: 7, year: 4, none: 0 };
  const width = Math.min(known[precision], known[otherPrecision]);
  return date.iso.slice(0, width) < other.iso.slice(0, width);
}

/**
 * «Guardar su recuerdo»: registra a quien falleció antes de tener cuenta y lo
 * despide en seguida. En el teléfono sigue con su foto, sin festejo; desde la
 * página única de escritorio (`one_page`) la foto llega con los datos.
 */
export async function rememberAnimal(prev: RememberFormState, formData: FormData): Promise<RememberFormState> {
  const user = await requireUser("/mis-mascotas/anteriores/agregar");
  const kind = readAnimalForm(formData);
  const birth = readDateForm(formData, "birth_");
  const death = readDateForm(formData);
  const fail = (message: string, errors: RememberFormState["errors"] = {}): RememberFormState => ({
    status: "error",
    message,
    errors,
    kind,
    birth,
    death,
    attempt: prev.attempt + 1,
  });

  const today = todayIn(await getMyTimeZone(user.id));
  const errors: RememberFormState["errors"] = {};
  const animal = animalSchema(today).safeParse({ ...kind, birthPrecision: "unknown" });
  if (!animal.success) {
    errors.kind = Object.fromEntries(animal.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
  }
  const born = parseDate(birth, toIsoDate(today));
  const died = parseDate(death, toIsoDate(today));
  if (Object.keys(born.errors ?? {}).length > 0) errors.birth = born.errors;
  const deathErrors = { ...died.errors };
  if (isBefore(died, death.precision, born, birth.precision)) {
    deathErrors[death.precision === "day" ? "date" : "year"] = t.form.dateInvalid;
  }
  const words = cleanWords(death.words);
  if ([...words].length > WORDS_MAX) deathErrors.words = t.form.wordsTooLong;
  if (Object.keys(deathErrors).length > 0) errors.death = deathErrors;
  if (!animal.success || errors.birth || errors.death) return fail(getMessages().health.validation.formTitle, errors);

  const supabase = await createSupabaseServerClient();
  const { data: animalId, error } = await supabase.rpc("create_animal", {
    p_name: animal.data.name,
    p_taxon_id: animal.data.taxonId,
    p_taxon_certainty: animal.data.taxonCertainty,
    p_birth_date: born.iso ?? undefined,
    p_birth_date_precision: born.iso && birth.precision !== "none" ? birth.precision : undefined,
    p_breed: animal.data.breed ?? undefined,
  });
  if (error) return fail(t.failed);
  const { error: farewellError } = await supabase.rpc("farewell_animal", {
    p_animal_id: animalId,
    p_deceased_on: died.iso ?? undefined,
    p_deceased_precision: died.iso && death.precision !== "none" ? death.precision : undefined,
    p_words: words || undefined,
  });
  const onePage = formData.get("one_page") === "1";
  const photoSaved = onePage ? await saveFormPhoto(animalId, formData) : true;
  revalidatePath("/", "layout");
  const memory = `/mis-mascotas/${encodeURIComponent(animalId)}`;
  // Ya se registró: si faltó despedirlo, se termina en su pantalla y no se registra dos veces.
  if (farewellError) redirect(`${memory}/despedir`);
  if (onePage) redirect(photoSaved ? memory : `${memory}?aviso=guardado-sin-foto`);
  redirect(`${memory}/foto?alta=1`);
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
