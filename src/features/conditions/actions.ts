"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { CONDITION_KINDS, CONDITION_NAME_MAX, CONDITION_NOTE_MAX, withoutAlert } from "@/domain/conditions/conditions";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";

const t = getMessages().conditions.errors;

export type ConditionField = "name" | "year" | "vet" | "note";
type FieldErrors = Partial<Record<ConditionField, string>>;
export type ConditionResult = { ok: true } | { ok: false; message: string; fieldErrors?: FieldErrors };

const fail = (message: string, fieldErrors?: FieldErrors): ConditionResult => ({ ok: false, message, fieldErrors });

const line = (max: number) =>
  z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().max(max, t.tooLong(max)).regex(/^\P{Cc}*$/u, t.invalidText));

const inputSchema = z.object({
  kind: z.enum(CONDITION_KINDS),
  name: line(CONDITION_NAME_MAX).refine(Boolean, t.nameRequired),
  suspected: z.boolean(),
  resolved: z.boolean(),
  medication: z.boolean(),
  month: z.string().regex(/^(?:[1-9]|1[0-2])?$/),
  year: z.string().trim(),
  vet: line(120),
  note: line(CONDITION_NOTE_MAX),
});

/** El mes y el año que se saben; un mes sin año no dice nada. */
function since(month: string, year: string, today: string): { on: string | null; precision: "month" | "year" | null; error?: string } {
  if (!year) return { on: null, precision: null, error: month ? t.yearRequired : undefined };
  const on = `${year}-${(month || "1").padStart(2, "0")}-01`;
  if (!/^\d{4}$/.test(year) || on < "1900" || on > today) return { on: null, precision: null, error: t.year };
  return { on, precision: month ? "month" : "year" };
}

/**
 * Agrega (`conditionId` nulo) o corrige. La base toma la persona de la sesión y
 * rechaza mascotas y consultas ajenas. `alert`: lo que se está pasando del
 * texto de antes. `visitId`: la consulta en la que se la encontraron.
 */
export async function saveCondition(
  animalId: string,
  conditionId: string | null,
  alert: string | null,
  visitId: string | null,
  formData: FormData,
): Promise<ConditionResult> {
  const user = await getCurrentUser();
  if (!user) return fail(t.session);
  const text = (name: string) => String(formData.get(name) ?? "");
  const parsed = inputSchema.safeParse({
    kind: text("kind"),
    name: text("name"),
    suspected: text("source") === "me",
    resolved: text("state") === "past",
    medication: text("medication") === "yes",
    month: text("month"),
    year: text("year"),
    vet: text("vet"),
    note: text("note"),
  });
  const today = toIsoDate(todayIn(await getMyTimeZone(user.id)));
  const when = since(text("month"), text("year").trim(), today);
  if (!parsed.success || when.error) {
    const fieldErrors: FieldErrors = when.error ? { year: when.error } : {};
    for (const issue of parsed.error?.issues ?? []) fieldErrors[issue.path[0] as ConditionField] ??= issue.message;
    return fail(t.review, fieldErrors);
  }

  const { data } = parsed;
  // Lo que no aplica a cada tipo no se guarda, aunque se haya elegido antes de cambiarlo.
  const isCondition = data.kind === "condition";
  const suspected = isCondition && data.suspected;
  const resolved = isCondition && data.resolved;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_condition", {
    p_animal_id: animalId,
    // La base admite nulo («nuevo»); los tipos generados no lo dicen.
    p_id: conditionId as string,
    p_input: {
      kind: data.kind,
      name: data.name,
      suspected,
      resolved,
      on_medication: isCondition && !suspected && !resolved && data.medication,
      since_on: when.on,
      since_precision: when.precision,
      veterinarian_name: isCondition && !suspected ? data.vet : null,
      note: data.note,
      // Solo cuenta al agregar.
      visit_id: visitId,
    },
  });
  if (error) return fail(error.code === "42501" ? t.gone : t.unexpected);
  // Si esto falla, el texto sigue ahí para volver a intentarlo: lo registrado ya se guardó.
  if (alert !== null) await removeAlert(animalId, alert);
  refresh();
  return { ok: true };
}

export async function voidCondition(conditionId: string): Promise<ConditionResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("void_condition", { p_id: conditionId });
  if (error) return fail(error.code === "42501" ? t.gone : t.unexpected);
  refresh();
  return { ok: true };
}

/** Quita del texto de antes algo que no es un antecedente. */
export async function dropAlert(animalId: string, alert: string): Promise<ConditionResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  if (!(await removeAlert(animalId, alert))) return fail(t.unexpected);
  refresh();
  return { ok: true };
}

/** «Ninguna que yo sepa», con la fecha de hoy de la persona. */
export async function declareNoConditions(animalId: string): Promise<ConditionResult> {
  const user = await getCurrentUser();
  if (!user) return fail(t.session);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("declare_no_conditions", {
    p_animal_id: animalId,
    p_today: toIsoDate(todayIn(await getMyTimeZone(user.id))),
  });
  if (error) return fail(error.code === "42501" ? t.gone : t.unexpected);
  refresh();
  return { ok: true };
}

async function removeAlert(animalId: string, alert: string): Promise<boolean> {
  const animal = await getMyAnimal(animalId);
  if (!animal) return false;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .update({ health_alerts: withoutAlert(animal.alerts, alert) })
    .eq("id", animalId)
    .select("id");
  return !error && data.length > 0;
}

function refresh() {
  revalidatePath("/mis-mascotas", "layout");
}
