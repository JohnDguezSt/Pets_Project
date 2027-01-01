"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "next/navigation";
import { daysBetween, todayIn, toIsoDate } from "@/domain/animals/age";
import { suggestParasite } from "@/domain/parasites/parasites";
import { ageInDays, shift } from "@/domain/vaccines/suggest";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { getCareState } from "@/server/care";
import { listHealthRecords } from "@/server/health";
import { getCurrentUser } from "@/server/auth";
import type { Json } from "@/server/database.types";
import { createSupabaseServerClient } from "@/server/supabase";
import { consultHref } from "@/features/consults/consult-view";
import { boosterHref, visitHref } from "@/features/visits/visit-view";
import { rememberVeterinarian } from "@/server/veterinarians";
import {
  type HealthFormState,
  type HealthKind,
  slugByKind,
} from "./form-state";
import { nextDueOf } from "./format";
import { livesIndoors } from "./vaccine-aid";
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
  return save(animalId, kind, prev, formData, `/mis-mascotas/${encodeURIComponent(animalId)}?aviso=${slugByKind[kind]}`);
}

/** El peso que se registra en la pantalla Peso (escritorio): se queda ahí. */
export async function recordWeightHere(
  animalId: string,
  prev: HealthFormState,
  formData: FormData,
): Promise<HealthFormState> {
  return save(animalId, "weight", prev, formData, `/mis-mascotas/${encodeURIComponent(animalId)}/peso?aviso=peso`);
}

/** La vacuna que se anota desde la pantalla Cartilla: se queda ahí. */
export async function recordVaccineHere(
  animalId: string,
  prev: HealthFormState,
  formData: FormData,
): Promise<HealthFormState> {
  return save(animalId, "vaccine", prev, formData, `/mis-mascotas/${encodeURIComponent(animalId)}/cartilla?aviso=vacuna`);
}

/** La nota que se anota desde una cita: se queda ahí, para elegir si va en la ficha. */
export async function recordNoteForVisit(
  animalId: string,
  appointmentId: string,
  prev: HealthFormState,
  formData: FormData,
): Promise<HealthFormState> {
  return save(animalId, "note", prev, formData, `${visitHref({ animalId: encodeURIComponent(animalId), id: encodeURIComponent(appointmentId) })}?aviso=nota`);
}

async function save(
  animalId: string,
  kind: HealthKind,
  prev: HealthFormState,
  formData: FormData,
  next: `/mis-mascotas/${string}`,
): Promise<HealthFormState> {
  const values = readHealthForm(formData);
  const attempt = prev.attempt + 1;
  const base = { status: "error" as const, values, attempt };

  const user = await getCurrentUser();
  if (!user) return { ...base, message: t.errors.session };

  const today = todayIn(await getMyTimeZone(user.id));
  const parsed = parseHealthForm(kind, values, today);
  if (!parsed.ok)
    return {
      ...base,
      message: t.validation.formTitle,
      fieldErrors: parsed.fieldErrors,
    };

  const { input } = parsed;
  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc("record_health", {
    p_animal_id: animalId,
    p_kind: kind,
    p_occurred_on: input.occurredOn,
    p_occurred_precision: input.precision,
    p_note: input.note ?? undefined,
    p_details: input.details as Json,
  });
  if (error) return { ...base, ...writeError(error.code, t.errors.notAllowed) };

  if (kind === "vaccine") await rememberVeterinarian(input.details.administered_by as string | null);
  // Salió de una consulta: queda unida a ella. Si ya no se puede, el registro igual se guardó.
  const visit = z.uuid().safeParse(formData.get("visit_id"));
  const linked = visit.success && !(await supabase.rpc("link_to_visit", { p_visit_id: visit.data, p_record_id: id })).error;
  revalidatePath("/mis-mascotas", "layout");
  if (linked) redirect(`${consultHref({ animalId: encodeURIComponent(animalId), id: visit.data })}?aviso=${slugByKind[kind]}`);
  redirect(wantsVisit(formData) && values.vaccineName ? boosterHref(encodeURIComponent(animalId), values.vaccineName.trim()) : next);
}

/** Se guardó con «Guardar y agendar cita». */
const wantsVisit = (formData: FormData) => formData.has("then_visit");

/** Traduce el código de error de la base a un mensaje en el formulario. */
function writeError(
  code: string | undefined,
  notAllowed: string,
): Pick<HealthFormState, "message" | "fieldErrors"> {
  switch (code) {
    case "22008": // fecha futura según la base (zona más adelantada del planeta)
      return {
        message: t.validation.formTitle,
        fieldErrors: { date: t.validation.dateFuture },
      };
    case "42501":
      return { message: notAllowed };
    case "55000":
      return { message: t.recordErrors.voided };
    default:
      return { message: t.errors.unexpected };
  }
}

/** Corregir desde su página: al guardar vuelve al detalle. */
export async function correctHealth(
  animalId: string,
  recordId: string,
  kind: HealthKind,
  prev: HealthFormState,
  formData: FormData,
): Promise<HealthFormState> {
  const result = await correct(recordId, kind, prev, formData);
  if (result.status === "error") return result;
  redirect(recordPath(animalId, recordId, "corregido"));
}

/** Corregir en la ventana (escritorio): se queda ahí, con los datos ya actualizados. */
export async function correctHealthHere(
  recordId: string,
  kind: HealthKind,
  prev: HealthFormState,
  formData: FormData,
): Promise<HealthFormState> {
  return correct(recordId, kind, prev, formData);
}

/**
 * Corrige un registro con correct_health(): la base guarda la versión
 * anterior y sube el número de versión. Nada se sobrescribe sin rastro.
 */
async function correct(
  recordId: string,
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
  if (!parsed.ok)
    return {
      ...base,
      message: t.validation.formTitle,
      fieldErrors: parsed.fieldErrors,
    };

  const { input } = parsed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("correct_health", {
    p_record_id: recordId,
    p_occurred_on: input.occurredOn,
    p_occurred_precision: input.precision,
    p_note: input.note ?? undefined,
    p_details: input.details as Json,
  });
  if (error) return { ...base, ...writeError(error.code, t.recordErrors.gone) };

  if (kind === "vaccine") await rememberVeterinarian(input.details.administered_by as string | null);
  revalidatePath("/mis-mascotas", "layout");
  return { status: "idle", values, attempt };
}

/**
 * «Ya se lo di»: registra hoy lo mismo que la vez anterior. Cada próxima fecha
 * vuelve a sugerirse; si la había puesto la persona, se respeta su intervalo.
 */
export async function giveAgain(animalId: string, recordId: string): Promise<{ id: string | null; next: string | null } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: t.errors.session };
  const timeZone = await getMyTimeZone(user.id);
  const [animal, records, care] = await Promise.all([getMyAnimal(animalId), listHealthRecords(animalId), getCareState(animalId, timeZone)]);
  const record = records.find((item) => item.id === recordId);
  if (!animal || !record?.parasite || record.status !== "active") return { error: t.recordErrors.gone };
  const { parasite } = record;
  const today = toIsoDate(todayIn(timeZone));
  // Dos toques seguidos, o desde otro teléfono: ya quedó.
  const already = records.find(
    (item) => item.status === "active" && item.parasite && item.occurredOn === today && parasite.targets.every(({ target }) => item.parasite!.targets.some((one) => one.target === target)),
  );
  if (already) return { id: null, next: nextDueOf(already)?.nextDueOn ?? null };

  const facts = { species: animal.speciesSlug, ageDays: ageInDays({ birthDate: animal.birthDate, birthPrecision: animal.birthDatePrecision }, today), indoors: livesIndoors(animal.speciesSlug, care) };
  const targets = parasite.targets.map(({ target, nextDueOn, nextDueSuggested }) => {
    const date = nextDueOn && !nextDueSuggested ? shift(today, { days: daysBetween(record.occurredOn, nextDueOn) }) : suggestParasite(facts, target, today, parasite.lasts).date;
    return { target, next_due_on: date, next_due_suggested: date !== null };
  });
  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc("record_health", {
    p_animal_id: animalId,
    p_kind: "parasite",
    p_occurred_on: today,
    p_occurred_precision: "day",
    p_details: { form: parasite.form, product: parasite.product, lasts: parasite.lasts, targets } as Json,
  });
  if (error) return { error: writeError(error.code, t.errors.notAllowed).message ?? t.errors.unexpected };
  revalidatePath("/", "layout");
  return { id, next: targets.flatMap((item) => item.next_due_on ?? []).sort()[0] ?? null };
}

/** Deshacer «Ya se lo di»: se anula lo recién registrado y vuelve el aviso anterior. */
export async function undoGiven(recordId: string): Promise<{ error: string | null }> {
  if (!z.uuid().safeParse(recordId).success || !(await getCurrentUser())) return { error: t.errors.unexpected };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("void_health", { p_record_id: recordId, p_reason: "mistake" });
  if (error) return { error: t.errors.unexpected };
  revalidatePath("/", "layout");
  return { error: null };
}

export type VoidFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: { reason?: string; note?: string };
  attempt: number;
};

const voidInput = z.object({
  reason: z.enum(["wrong_animal", "mistake", "repeated", "other"], {
    error: () => t.voidDialog.reasonRequired,
  }),
  note: z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().max(200, t.voidDialog.noteTooLong))
    .transform((value) => value || undefined),
});

/** Anular desde su página: vuelve al detalle con el aviso. */
export async function voidHealth(
  animalId: string,
  recordId: string,
  prev: VoidFormState,
  formData: FormData,
): Promise<VoidFormState> {
  const result = await voidRecord(recordId, prev, formData);
  if (result.status === "error") return result;
  redirect(recordPath(animalId, recordId, "anulado"));
}

/** Anular en la ventana (escritorio): se queda ahí. */
export async function voidHealthHere(
  recordId: string,
  prev: VoidFormState,
  formData: FormData,
): Promise<VoidFormState> {
  return voidRecord(recordId, prev, formData);
}

/** Anula un registro con un motivo (void_health). Sale del Resumen y queda en el Historial. */
async function voidRecord(
  recordId: string,
  prev: VoidFormState,
  formData: FormData,
): Promise<VoidFormState> {
  const attempt = prev.attempt + 1;
  const base = { status: "error" as const, attempt };

  const user = await getCurrentUser();
  if (!user) return { ...base, message: t.errors.session };

  const parsed = voidInput.safeParse({
    reason: formData.get("reason") ?? undefined,
    note: String(formData.get("void_note") ?? ""),
  });
  if (!parsed.success) {
    const fieldErrors: VoidFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] === "note" ? "note" : "reason";
      fieldErrors[field] ??= issue.message;
    }
    return { ...base, message: t.validation.formTitle, fieldErrors };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("void_health", {
    p_record_id: recordId,
    // «Está repetida» no es un motivo de la base: va como otro, con su nota.
    ...(parsed.data.reason === "repeated"
      ? { p_reason: "other" as const, p_note: getMessages().consults.repeated }
      : { p_reason: parsed.data.reason, p_note: parsed.data.note }),
  });
  if (error)
    return {
      ...base,
      message: writeError(error.code, t.recordErrors.gone).message,
    };

  revalidatePath("/mis-mascotas", "layout");
  return { status: "idle", attempt };
}

function recordPath(animalId: string, recordId: string, notice: string) {
  return `/mis-mascotas/${encodeURIComponent(animalId)}/registros/${encodeURIComponent(recordId)}?aviso=${notice}`;
}
