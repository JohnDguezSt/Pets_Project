"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toIsoDate, todayIn } from "@/domain/animals/age";
import { consultHref } from "@/features/consults/consult-view";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import type { Json } from "@/server/database.types";
import { createSupabaseServerClient } from "@/server/supabase";
import { parseTreatmentForm, readTreatmentForm, type TreatmentField, type TreatmentFormValues } from "./schemas";

const t = getMessages().treatments;

export type TreatmentFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<TreatmentField, string>>;
  values?: TreatmentFormValues;
  /** Cambia en cada respuesta para volver a montar los campos con `values`. */
  attempt: number;
};

type Prepared =
  | { ok: false; state: Omit<TreatmentFormState, "attempt"> }
  | { ok: true; input: Record<string, unknown>; values: TreatmentFormValues };

async function prepare(formData: FormData): Promise<Prepared> {
  const values = readTreatmentForm(formData);
  const user = await getCurrentUser();
  if (!user) return { ok: false, state: { status: "error", values, message: t.errors.session } };
  const timeZone = await getMyTimeZone(user.id);
  const parsed = parseTreatmentForm(values, toIsoDate(todayIn(timeZone)));
  if (!parsed.ok)
    return { ok: false, state: { status: "error", values, message: t.validation.formTitle, fieldErrors: parsed.fieldErrors } };
  return { ok: true, input: { ...parsed.input, time_zone: timeZone }, values };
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
 * «Activar»: crea el tratamiento y todas sus tomas con create_treatment().
 * Si viene de «Cambiar horario», termina después el tratamiento anterior.
 * La base toma la identidad de la sesión; aquí no se envía ninguna persona.
 */
export async function createTreatment(
  animalId: string,
  replaces: string | null,
  /** La consulta en la que se indicó. */
  visitId: string | null,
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

  const linked = visitId !== null && !(await supabase.rpc("link_to_visit", { p_visit_id: visitId, p_treatment_id: id })).error;

  revalidatePath("/mis-mascotas", "layout");
  if (linked) redirect(`${consultHref({ animalId: encodeURIComponent(animalId), id: visitId })}?aviso=tratamiento`);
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
