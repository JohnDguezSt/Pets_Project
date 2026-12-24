"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { todayIn } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import { findMyAnimalByMicrochip, getMyAnimal, getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";
import type { AnimalField, AnimalFormState, AnimalFormValues } from "./form-state";
import { type AnimalInput, animalSchema, readAnimalForm } from "./schemas";
import { storePhoto, takenOnOf } from "./store-photo";

const t = getMessages().animalForm;

type Parsed = { ok: true; input: AnimalInput } | { ok: false; state: AnimalFormState };

const FIELDS: readonly AnimalField[] = ["name", "taxon", "birth", "arrived", "breed", "marks", "alerts", "microchip"];

/** Sesión + validación comunes al alta y a la edición (`animalId`: el que se edita). */
async function parseAnimal(prev: AnimalFormState, formData: FormData, animalId?: string): Promise<Parsed> {
  const values = readAnimalForm(formData);
  const attempt = prev.attempt + 1;

  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, state: { status: "error", message: t.errors.session, values, attempt } };
  }

  const today = todayIn(await getMyTimeZone(user.id));
  const parsed = animalSchema(today).safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<AnimalField, string>> = {};
    for (const issue of parsed.error.issues) {
      const field = FIELDS.find((name) => name === issue.path[0]);
      if (field && !fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }
    return { ok: false, state: { status: "error", message: t.validation.formTitle, fieldErrors, values, attempt } };
  }

  // Microchip repetido entre los animales de la persona: se avisa una vez y, si vuelve a guardar, se acepta.
  const { microchip } = parsed.data;
  if (microchip && values.microchipSeen !== microchip) {
    const repeatedMicrochip = await findMyAnimalByMicrochip(microchip, animalId);
    if (repeatedMicrochip) {
      return {
        ok: false,
        state: { status: "error", repeatedMicrochip, values: { ...values, microchipSeen: microchip }, attempt },
      };
    }
  }
  return { ok: true, input: parsed.data };
}

/** Traduce los errores de PostgreSQL que la persona puede corregir. */
function databaseError(code: string, values: AnimalFormValues, attempt: number): AnimalFormState {
  const base = { status: "error" as const, message: t.validation.formTitle, values, attempt };
  switch (code) {
    case "22008": // fecha futura según la base (zona más adelantada del planeta)
      return { ...base, fieldErrors: { birth: t.validation.birthFuture } };
    case "23503": // la especie no existe en el catálogo
      return { ...base, fieldErrors: { taxon: t.validation.speciesRequired } };
    case "42501":
      return { ...base, message: t.errors.session };
    default:
      return { ...base, message: t.errors.unexpected };
  }
}

/**
 * Guarda la foto que se agregó en el mismo formulario (escritorio), si la hay.
 * Devuelve false si no se pudo: los datos ya quedaron guardados y se avisa en el perfil.
 */
async function saveFormPhoto(animalId: string, formData: FormData): Promise<boolean> {
  if (!formData.has("photo")) return true;
  // Al reencuadrar se reemplaza la principal; cuál es lo dice la base, no el formulario.
  const current =
    formData.get("reframe") === "1" ? (await getMyAnimal(animalId))?.photoPath?.split("/")[1] : undefined;
  const stored = await storePhoto(
    animalId,
    formData,
    current ? { replaces: current } : { main: true, takenOn: await takenOnOf(formData.get("takenOn")) },
  );
  return typeof stored === "string";
}

/**
 * Registra un animal con create_animal(): la base toma la identidad de la
 * sesión (auth.uid()) y crea el animal y el vínculo de tutor en una sola
 * transacción. Aquí no se envía ningún identificador de persona. Desde la página
 * única de escritorio (`one_page`) llega también la foto y se va directo al perfil.
 */
export async function createAnimal(prev: AnimalFormState, formData: FormData): Promise<AnimalFormState> {
  const parsed = await parseAnimal(prev, formData);
  if (!parsed.ok) return parsed.state;

  const { input } = parsed;
  const supabase = await createSupabaseServerClient();
  const { data: animalId, error } = await supabase.rpc("create_animal", {
    p_name: input.name,
    p_taxon_id: input.taxonId,
    p_taxon_certainty: input.taxonCertainty,
    p_sex: input.sex ?? undefined,
    p_sterilized: input.sterilized ?? undefined,
    p_birth_date: input.birthDate ?? undefined,
    p_birth_date_precision: input.birthDatePrecision ?? undefined,
    p_breed: input.breed ?? undefined,
    p_distinguishing_marks: input.marks ?? undefined,
    p_microchip: input.microchip ?? undefined,
  });
  if (error) return databaseError(error.code, readAnimalForm(formData), prev.attempt + 1);

  const onePage = formData.get("one_page") === "1";
  const photoSaved = onePage ? await saveFormPhoto(animalId, formData) : true;
  // Vacía la caché del navegador para Mis mascotas y sus perfiles.
  revalidatePath("/mis-mascotas", "layout");
  if (onePage) redirect(`/mis-mascotas/${encodeURIComponent(animalId)}?aviso=${photoSaved ? "alta" : "alta-sin-foto"}`);
  redirect(`/mis-mascotas/${encodeURIComponent(animalId)}/foto?alta=1`);
}

/**
 * Guarda cambios del perfil. Es un UPDATE normal con la sesión de la
 * persona: los permisos por columna y la política animals_update_tutor
 * deciden si se aplica. Si no es tutora, no se actualiza ninguna fila.
 */
export async function updateAnimal(
  animalId: string,
  prev: AnimalFormState,
  formData: FormData,
): Promise<AnimalFormState> {
  const parsed = await parseAnimal(prev, formData, animalId);
  if (!parsed.ok) return parsed.state;

  const { input } = parsed;
  const values = readAnimalForm(formData);
  const attempt = prev.attempt + 1;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .update({
      name: input.name,
      taxon_id: input.taxonId,
      taxon_certainty: input.taxonCertainty,
      sex: input.sex,
      sterilized: input.sterilized,
      birth_date: input.birthDate,
      birth_date_precision: input.birthDatePrecision,
      // Solo si el formulario los preguntó: undefined no se envía.
      arrived_on: input.arrivedOn,
      celebrate_months: input.celebrateMonths,
      breed: input.breed,
      distinguishing_marks: input.marks,
      health_alerts: input.alerts,
      microchip: input.microchip,
    })
    .eq("id", animalId)
    .select("id");
  if (error) return databaseError(error.code, values, attempt);
  if (data.length === 0) {
    return { status: "error", message: t.errors.notAllowed, values, attempt };
  }

  const photoSaved = await saveFormPhoto(animalId, formData);
  revalidatePath("/", "layout");
  redirect(`/mis-mascotas/${encodeURIComponent(animalId)}?aviso=${photoSaved ? "guardado" : "guardado-sin-foto"}`);
}
