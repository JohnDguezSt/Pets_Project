"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { todayIn } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import type { Json } from "@/server/database.types";
import { createSupabaseServerClient } from "@/server/supabase";
import { type HealthFormState, type HealthKind, slugByKind } from "./form-state";
import { parseHealthForm, readHealthForm } from "./schemas";

const t = getMessages().health;

/**
 * Registra una vacuna, un peso o una nota con record_health(). La base toma
 * la identidad de la sesión (auth.uid()) y exige ser tutor vigente del
 * animal; aquí no se envía ningún identificador de persona.
 */
export async function recordHealth(
  animalId: string,
  kind: HealthKind,
  prev: HealthFormState,
  formData: FormData,
): Promise<HealthFormState> {
  const values = readHealthForm(formData);
  const attempt = prev.attempt + 1;
  const base = { status: "error" as const, values, attempt };

  const user = await getCurrentUser();
  if (!user) return { ...base, message: t.errors.session };

  const today = todayIn(await getMyTimeZone(user.id));
  const parsed = parseHealthForm(kind, values, today);
  if (!parsed.ok) return { ...base, message: t.validation.formTitle, fieldErrors: parsed.fieldErrors };

  const { input } = parsed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("record_health", {
    p_animal_id: animalId,
    p_kind: kind,
    p_occurred_on: input.occurredOn,
    p_occurred_precision: input.precision,
    p_note: input.note ?? undefined,
    p_details: input.details as Json,
  });

  if (error) {
    switch (error.code) {
      case "22008": // fecha futura según la base (zona más adelantada del planeta)
        return { ...base, message: t.validation.formTitle, fieldErrors: { date: t.validation.dateFuture } };
      case "42501":
        return { ...base, message: t.errors.notAllowed };
      default:
        return { ...base, message: t.errors.unexpected };
    }
  }

  revalidatePath("/mis-mascotas", "layout");
  redirect(`/mis-mascotas/${encodeURIComponent(animalId)}?aviso=${slugByKind[kind]}`);
}
