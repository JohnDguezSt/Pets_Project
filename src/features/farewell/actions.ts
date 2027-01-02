"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import { findMyAnimalByMicrochip, getMyAnimal, getMyTimeZone } from "@/server/animals";
import { getCurrentUser, requireUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";
import { animalSchema, readAnimalForm } from "@/features/animals/schemas";
import { saveFormPhoto } from "@/features/animals/store-photo";
import { type ActionError, type FarewellFormState, type FarewellPrecision, type FarewellValues, WORDS_MAX } from "./form-state";
import { cleanWords, type ParsedDate, parseDate, readDateForm } from "./form-values";
import type { MemoryFormState } from "./remember-state";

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

/** Lee y revisa los datos de quien falleció; con algo que corregir, el estado que lo dice. */
async function readMemory(userId: string, prev: MemoryFormState, formData: FormData, animalId?: string) {
  const kind = readAnimalForm(formData);
  const birth = readDateForm(formData, "birth_");
  const death = readDateForm(formData);
  const fail = (message?: string, more: Partial<MemoryFormState> = {}): MemoryFormState => ({
    status: "error",
    message,
    errors: {},
    kind,
    birth,
    death,
    attempt: prev.attempt + 1,
    ...more,
  });

  const today = todayIn(await getMyTimeZone(userId));
  const errors: MemoryFormState["errors"] = {};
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
  const invalid = getMessages().health.validation.formTitle;
  if (!animal.success || errors.birth || errors.death) return { ok: false as const, state: fail(invalid, { errors }) };

  // Microchip repetido: se avisa una vez y, si vuelve a guardar, se acepta.
  const { microchip } = animal.data;
  if (microchip && kind.microchipSeen !== microchip) {
    const repeatedMicrochip = await findMyAnimalByMicrochip(microchip, animalId);
    if (repeatedMicrochip) {
      return { ok: false as const, state: fail(undefined, { repeatedMicrochip, kind: { ...kind, microchipSeen: microchip } }) };
    }
  }
  const precise = (date: ParsedDate, { precision }: FarewellValues) => (date.iso && precision !== "none" ? precision : null);
  return {
    ok: true as const,
    fail,
    input: animal.data,
    born: { date: born.iso, precision: precise(born, birth) },
    died: { date: died.iso, precision: precise(died, death) },
    words,
  };
}

/** «Guardar un recuerdo»: registra a quien falleció antes de tener cuenta y lo despide en seguida, con su foto. */
export async function rememberAnimal(prev: MemoryFormState, formData: FormData): Promise<MemoryFormState> {
  const user = await requireUser("/mis-mascotas/anteriores/agregar");
  const read = await readMemory(user.id, prev, formData);
  if (!read.ok) return read.state;
  const { input, born, died, words, fail } = read;

  const supabase = await createSupabaseServerClient();
  const { data: animalId, error } = await supabase.rpc("create_animal", {
    p_name: input.name,
    p_taxon_id: input.taxonId,
    p_taxon_certainty: input.taxonCertainty,
    p_sex: input.sex ?? undefined,
    p_birth_date: born.date ?? undefined,
    p_birth_date_precision: born.precision ?? undefined,
    p_breed: input.breed ?? undefined,
    p_distinguishing_marks: input.marks ?? undefined,
    p_microchip: input.microchip ?? undefined,
    p_color: input.color ?? undefined,
    p_looks_like: input.looksLike ?? undefined,
  });
  if (error) return fail(t.failed);
  const { error: farewellError } = await supabase.rpc("farewell_animal", {
    p_animal_id: animalId,
    p_deceased_on: died.date ?? undefined,
    p_deceased_precision: died.precision ?? undefined,
    p_words: words || undefined,
  });
  const photoSaved = await saveFormPhoto(animalId, formData);
  revalidatePath("/", "layout");
  const memory = `/mis-mascotas/${encodeURIComponent(animalId)}`;
  // Ya se registró: si faltó despedirlo, se termina en su pantalla y no se registra dos veces.
  if (farewellError) redirect(`${memory}/despedir`);
  redirect(photoSaved ? memory : `${memory}?aviso=guardado-sin-foto`);
}

/**
 * «Editar datos» de quien ya falleció. Los permisos los decide la base: la
 * política animals_update_tutor y farewell_animal(), que aquí solo corrige la
 * fecha y las palabras.
 */
export async function updateMemory(animalId: string, prev: MemoryFormState, formData: FormData): Promise<MemoryFormState> {
  const user = await requireUser(`/mis-mascotas/${animalId}/editar`);
  const read = await readMemory(user.id, prev, formData, animalId);
  if (!read.ok) return read.state;
  const { input, born, died, words, fail } = read;
  const animal = await getMyAnimal(animalId);
  if (!animal?.canKeep || animal.status !== "deceased") return fail(getMessages().animalForm.errors.notAllowed);

  const supabase = await createSupabaseServerClient();
  const saveData = async () => {
    const { data, error } = await supabase
      .from("animals")
      .update({
        name: input.name,
        taxon_id: input.taxonId,
        taxon_certainty: input.taxonCertainty,
        sex: input.sex,
        birth_date: born.date,
        birth_date_precision: born.precision,
        breed: input.breed,
        distinguishing_marks: input.marks,
        microchip: input.microchip,
        color: input.color,
        looks_like: input.looksLike,
      })
      .eq("id", animalId)
      .eq("status", "deceased")
      .select("id");
    return !error && data.length > 0;
  };
  const saveFarewell = async () => {
    const { error } = await supabase.rpc("farewell_animal", {
      p_animal_id: animalId,
      p_deceased_on: died.date ?? undefined,
      p_deceased_precision: died.precision ?? undefined,
      p_words: words || undefined,
    });
    return !error;
  };
  // La base revisa las dos fechas en cada paso: primero la que no choca con la que aún está guardada.
  const deathFirst = Boolean(born.date && animal.deceasedOn && born.date > animal.deceasedOn);
  const saved = deathFirst ? (await saveFarewell()) && (await saveData()) : (await saveData()) && (await saveFarewell());
  if (!saved) return fail(t.failed);

  const photoSaved = await saveFormPhoto(animalId, formData);
  revalidatePath("/", "layout");
  redirect(`/mis-mascotas/${encodeURIComponent(animalId)}?aviso=${photoSaved ? "guardado" : "guardado-sin-foto"}`);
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
