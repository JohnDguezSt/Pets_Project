"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toIsoDate, todayIn } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import type { Json } from "@/server/database.types";
import { createSupabaseServerClient } from "@/server/supabase";
import { parseTreatmentForm, readTreatmentForm, type TreatmentField, type TreatmentFormValues } from "./schemas";

const t = getMessages().treatments;

export type TreatmentFormState = {
  status: "idle" | "error" | "preview";
  message?: string;
  fieldErrors?: Partial<Record<TreatmentField, string>>;
  values?: TreatmentFormValues;
  /** Tomas calculadas por la base (instantes ISO) para el paso «Revisar». */
  doses?: string[];
  /** Zona horaria con la que se calcularon. */
  timeZone?: string;
  /** Cambia en cada respuesta para volver a montar los campos con `values`. */
  attempt: number;
};

type Prepared =
  | { ok: false; state: Omit<TreatmentFormState, "attempt"> }
  | { ok: true; input: Record<string, unknown>; timeZone: string; values: TreatmentFormValues };

async function prepare(formData: FormData): Promise<Prepared> {
  const values = readTreatmentForm(formData);
  const user = await getCurrentUser();
  if (!user) return { ok: false, state: { status: "error", values, message: t.errors.session } };
  const timeZone = await getMyTimeZone(user.id);
  const parsed = parseTreatmentForm(values, toIsoDate(todayIn(timeZone)));
  if (!parsed.ok)
    return { ok: false, state: { status: "error", values, message: t.validation.formTitle, fieldErrors: parsed.fieldErrors } };
  return { ok: true, input: { ...parsed.input, time_zone: timeZone }, timeZone, values };
}

/** Traduce un error de la base a un mensaje en el formulario. */
function dbError(code: string | undefined, message: string | undefined): Pick<TreatmentFormState, "message" | "fieldErrors"> {
  if (code === "42501") return { message: t.errors.notAllowed };
  if (code === "22008" || code === "22023") {
    // La base repite las reglas del formulario; si algo se escapó, se marca el periodo.
    const field: TreatmentField = /inicio|fin|días/i.test(message ?? "") ? "end" : "times";
    return { message: t.validation.formTitle, fieldErrors: { [field]: message ?? t.validation.noDoses } };
  }
  return { message: t.errors.unexpected };
}

/**
 * Paso «Revisar»: calcula las tomas con preview_treatment() sin guardar nada,
 * para mostrar el resumen exacto que se activará.
 */
export async function previewTreatment(animalId: string, prev: TreatmentFormState, formData: FormData): Promise<TreatmentFormState> {
  const attempt = prev.attempt + 1;
  const prepared = await prepare(formData);
  if (!prepared.ok) return { ...prepared.state, attempt };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("preview_treatment", {
    p_animal_id: animalId,
    p_input: prepared.input as Json,
  });
  if (error) return { status: "error", values: prepared.values, attempt, ...dbError(error.code, error.message) };
  const doses = (data ?? []).map((row) => row.scheduled_at);
  if (doses.length === 0)
    return {
      status: "error",
      values: prepared.values,
      attempt,
      message: t.validation.formTitle,
      fieldErrors: { times: t.validation.noDoses },
    };
  return { status: "preview", values: prepared.values, doses, timeZone: prepared.timeZone, attempt };
}

/**
 * «Activar»: crea el tratamiento y todas sus tomas con create_treatment().
 * Si viene de «Cambiar horario», termina después el tratamiento anterior.
 * La base toma la identidad de la sesión; aquí no se envía ninguna persona.
 */
export async function createTreatment(
  animalId: string,
  replaces: string | null,
  prev: TreatmentFormState,
  formData: FormData,
): Promise<TreatmentFormState> {
  const attempt = prev.attempt + 1;
  const prepared = await prepare(formData);
  if (!prepared.ok) return { ...prepared.state, attempt };

  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc("create_treatment", {
    p_animal_id: animalId,
    p_input: prepared.input as Json,
  });
  if (error || !id) return { status: "error", values: prepared.values, attempt, ...dbError(error?.code, error?.message) };

  if (replaces) {
    // Si ya estaba terminado (otra pestaña), no pasa nada: el nuevo ya está activo.
    await supabase.rpc("finish_treatment", { p_treatment_id: replaces });
  }

  revalidatePath("/mis-mascotas", "layout");
  redirect(`/mis-mascotas/${encodeURIComponent(animalId)}/tratamientos/${encodeURIComponent(id)}?aviso=activado`);
}

export type FinishState = { status: "idle" | "error"; message?: string; attempt: number };

/** «Terminar tratamiento»: cancela las tomas que faltan (finish_treatment). */
export async function finishTreatment(animalId: string, treatmentId: string, prev: FinishState): Promise<FinishState> {
  const attempt = prev.attempt + 1;
  const user = await getCurrentUser();
  if (!user) return { status: "error", message: t.errors.session, attempt };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("finish_treatment", { p_treatment_id: treatmentId });
  if (error)
    return {
      status: "error",
      attempt,
      message: error.code === "55000" ? t.errors.notActive : error.code === "42501" ? t.errors.gone : t.errors.unexpected,
    };
  revalidatePath("/mis-mascotas", "layout");
  redirect(`/mis-mascotas/${encodeURIComponent(animalId)}/tratamientos/${encodeURIComponent(treatmentId)}?aviso=terminado`);
}

/**
 * Un solo envío para el asistente: «Revisar» (paso 4) calcula las tomas y
 * «Activar» (paso 5) guarda. El campo oculto `intent` dice cuál.
 */
export async function submitTreatment(
  animalId: string,
  replaces: string | null,
  prev: TreatmentFormState,
  formData: FormData,
): Promise<TreatmentFormState> {
  return formData.get("intent") === "activate"
    ? createTreatment(animalId, replaces, prev, formData)
    : previewTreatment(animalId, prev, formData);
}
