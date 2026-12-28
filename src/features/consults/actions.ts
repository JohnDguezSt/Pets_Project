"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { parseWeightField } from "@/features/health/schemas";
import { line } from "@/features/visits/fields";
import { MAX_LINE, VISIT_REASONS } from "@/features/visits/visit-view";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import type { Json } from "@/server/database.types";
import { getHealthRecord } from "@/server/health";
import { createSupabaseServerClient } from "@/server/supabase";
import { MAX_ANSWER, MAX_INSTRUCTIONS } from "./consult-view";

const t = getMessages().visits.errors;
const tc = getMessages().consults.errors;

export type ConsultField = "instructions" | "vet" | "weight";
export type ConsultProblem = {
  ok: false;
  message: string;
  fieldErrors?: Partial<Record<ConsultField, string>>;
  /** El error de cada respuesta, en el orden de las preguntas. */
  answerErrors?: (string | undefined)[];
};
export type ConsultResult = { ok: true; id: string } | ConsultProblem;

/** De dónde sale una consulta nueva: de una cita, o de una fecha que ya pasó. */
export type ConsultSource = { animalId: string } & (
  | { appointmentId: string }
  | { appointmentId?: undefined; day: string; reason: string; detail: string }
);

const fail = (message: string, rest?: Omit<ConsultProblem, "ok" | "message">): ConsultProblem => ({ ok: false, message, ...rest });

const instructionsInput = z
  .string()
  .transform((value) => value.replace(/\r\n?/g, "\n").trim())
  .pipe(
    z
      .string()
      .max(MAX_INSTRUCTIONS, t.tooLong(MAX_INSTRUCTIONS))
      .refine((value) => !/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), t.invalidText),
  );

type Written = { attended_by: string | null; instructions: string | null; answers: string[]; weight: { value: number; unit: string } | null };

/** Lo que se escribió en «¿Cómo les fue?», ya limpio, o qué hay que corregir. Nada es obligatorio. */
function read(formData: FormData): { data: Written } | ConsultProblem {
  const text = (name: string) => String(formData.get(name) ?? "");
  const instructions = instructionsInput.safeParse(text("instructions"));
  const vet = line(120).safeParse(text("vet"));
  const answers = formData.getAll("answer").map((answer) => line(MAX_ANSWER).safeParse(String(answer)));
  const weight = text("value").trim() ? parseWeightField(text("value"), text("unit")) : null;

  const fieldErrors: ConsultProblem["fieldErrors"] = {};
  if (!instructions.success) fieldErrors.instructions = instructions.error.issues[0]?.message;
  if (!vet.success) fieldErrors.vet = vet.error.issues[0]?.message;
  if (weight && "error" in weight) fieldErrors.weight = weight.error;
  const answerErrors = answers.map((answer) => answer.error?.issues[0]?.message);
  if (!instructions.success || !vet.success || (weight && "error" in weight) || answerErrors.some(Boolean))
    return fail(t.review, { fieldErrors, answerErrors });
  return {
    data: { attended_by: vet.data || null, instructions: instructions.data || null, answers: answers.map((answer) => answer.data ?? ""), weight },
  };
}

const directInput = z.object({
  day: z.string().refine((value) => parseCivilDate(value) !== null && value >= "1900-01-01", t.day),
  reason: z.enum(VISIT_REASONS),
  detail: line(MAX_LINE),
});

/** Guarda la consulta en el historial. Si viene de una cita, la cita queda como «ya fueron». */
export async function recordConsult(source: ConsultSource, formData: FormData): Promise<ConsultResult> {
  const user = await getCurrentUser();
  if (!user) return fail(t.session);
  if (!z.uuid().safeParse(source.animalId).success) return fail(tc.notAllowed);
  const written = read(formData);
  if (!("data" in written)) return written;

  const { weight, ...details } = written.data;
  const params: { p_details: Record<string, Json>; p_appointment_id?: string; p_occurred_on?: string } = { p_details: { ...details, weight } };
  if (source.appointmentId !== undefined) {
    if (!z.uuid().safeParse(source.appointmentId).success) return fail(t.gone);
    params.p_appointment_id = source.appointmentId;
  } else {
    const direct = directInput.safeParse(source);
    if (!direct.success) return fail(direct.error.issues[0]?.message ?? t.unexpected);
    if (direct.data.day > toIsoDate(todayIn(await getMyTimeZone(user.id)))) return fail(tc.future);
    params.p_occurred_on = direct.data.day;
    Object.assign(params.p_details, { reason: direct.data.reason, detail: direct.data.detail || null, questions: [], answers: [] });
  }

  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc("record_visit", { p_animal_id: source.animalId, ...params });
  if (error) {
    if (error.code === "22008") return fail(tc.future);
    if (error.code === "55000") return fail(t.gone);
    return fail(error.code === "42501" ? tc.notAllowed : t.unexpected);
  }
  refresh();
  return { ok: true, id };
}

/** Corrige lo que se contó. El día, el motivo y las preguntas se conservan; la base guarda la versión anterior. */
export async function correctConsult(animalId: string, consultId: string, formData: FormData): Promise<ConsultResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  const written = read(formData);
  if (!("data" in written)) return written;
  const found = await getHealthRecord(animalId, consultId);
  const visit = found?.record.visit;
  if (!found || !visit) return fail(tc.gone);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("correct_visit", {
    p_visit_id: consultId,
    p_occurred_on: found.record.occurredOn,
    p_occurred_precision: found.record.precision,
    p_details: {
      ...written.data,
      reason: visit.reason,
      detail: visit.detail,
      questions: visit.questions.map(({ question }) => question),
    },
  });
  if (error) return fail(error.code === "42501" || error.code === "55000" ? tc.gone : t.unexpected);
  refresh();
  return { ok: true, id: consultId };
}

function refresh() {
  revalidatePath("/");
  revalidatePath("/agenda");
  revalidatePath("/veterinarios");
  revalidatePath("/mis-mascotas", "layout");
}
