"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { addDays } from "@/features/treatments/schemas";
import { getMessages } from "@/i18n";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";
import { line } from "./fields";
import { MAX_DAYS_AHEAD, MAX_LINE, MAX_NOTES, MAX_QUESTIONS, VISIT_REASONS } from "./visit-view";

const t = getMessages().visits.errors;

export type VisitField = "day" | "vet" | "detail" | "questions";
export type VisitProblem = { ok: false; message: string; fieldErrors?: Partial<Record<VisitField, string>> };
export type VisitResult = { ok: true } | VisitProblem;

const fail = (message: string, fieldErrors?: VisitProblem["fieldErrors"]): VisitProblem => ({ ok: false, message, fieldErrors });

const questionsInput = z
  .array(line(MAX_LINE))
  .transform((list) => list.filter(Boolean))
  .pipe(z.array(z.string()).max(MAX_QUESTIONS, getMessages().visits.questions.full(MAX_QUESTIONS)));

const input = z.object({
  reason: z.enum(VISIT_REASONS),
  day: z.string().refine((value) => parseCivilDate(value) !== null, t.day),
  time: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]),
  vet: line(120),
  detail: line(MAX_LINE),
});

type Input = z.infer<typeof input> & { questions?: string[] };

/** Lo que se escribió, ya limpio, o qué hay que corregir. El día se compara con el de la persona; la base vuelve a comprobarlo. */
function read(formData: FormData, today: string, savedDay?: string): { data: Input } | VisitProblem {
  const text = (name: string) => String(formData.get(name) ?? "");
  const fields = input.safeParse({ reason: text("reason"), day: text("day"), time: text("time"), vet: text("vet"), detail: text("detail") });
  const questions = questionsInput.safeParse(formData.getAll("question").map(String));
  const fieldErrors: VisitProblem["fieldErrors"] = {};
  for (const issue of fields.error?.issues ?? []) {
    const field = issue.path[0];
    if (field === "reason" || field === "time") return fail(t.unexpected);
    fieldErrors[field as VisitField] ??= issue.message;
  }
  if (!questions.success) fieldErrors.questions = questions.error.issues[0]?.message;
  if (fields.success && fields.data.day !== savedDay) {
    if (fields.data.day < today) fieldErrors.day = t.past;
    else if (fields.data.day > addDays(today, MAX_DAYS_AHEAD)) fieldErrors.day = t.far;
  }
  if (!fields.success || !questions.success || Object.keys(fieldErrors).length > 0) return fail(t.review, fieldErrors);
  return { data: { ...fields.data, questions: questions.data } };
}

const params = ({ reason, day, time, vet, detail }: Input) => ({
  reason,
  scheduled_on: day,
  scheduled_time: time || null,
  veterinarian: vet || null,
  detail: detail || null,
});

/** Traduce el código de error de la base. */
const problemOf = (code: string | undefined, notFound: string): VisitProblem =>
  code === "22008" ? fail(t.review, { day: t.past }) : fail(code === "42501" || code === "55000" ? notFound : t.unexpected);

/** Agenda una cita. La base exige ser tutor vigente de un animal activo. */
export async function scheduleAppointment(animalId: string, formData: FormData): Promise<{ ok: true; id: string } | VisitProblem> {
  const user = await getCurrentUser();
  if (!user) return fail(t.session);
  if (!z.uuid().safeParse(animalId).success) return fail(t.notAllowed);
  const parsed = read(formData, toIsoDate(todayIn(await getMyTimeZone(user.id))));
  if (!("data" in parsed)) return parsed;
  const fromVisit = z.uuid().safeParse(formData.get("from_visit"));
  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc("schedule_appointment", {
    p_animal_id: animalId,
    p_input: { ...params(parsed.data), questions: parsed.data.questions ?? [], from_visit_id: fromVisit.data ?? null },
  });
  if (error) return problemOf(error.code, t.notAllowed);
  refresh();
  return { ok: true, id };
}

/** Cambia día, hora, motivo, veterinario o detalle. `savedDay`: el que ya tenía, que puede haber pasado. */
export async function changeAppointment(appointmentId: string, savedDay: string, formData: FormData): Promise<VisitResult> {
  const user = await getCurrentUser();
  if (!user) return fail(t.session);
  const parsed = read(formData, toIsoDate(todayIn(await getMyTimeZone(user.id))), savedDay);
  if (!("data" in parsed)) return parsed;
  return update(appointmentId, params(parsed.data));
}

/** Guarda la lista completa de preguntas. */
export async function saveQuestions(appointmentId: string, questions: string[]): Promise<VisitResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  const parsed = questionsInput.safeParse(questions);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? t.unexpected);
  return update(appointmentId, { questions: parsed.data });
}

/** Guarda qué notas van en la ficha. La base rechaza las que no son de esa mascota o se anularon. */
export async function saveNotes(appointmentId: string, noteIds: string[]): Promise<VisitResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  const parsed = z.array(z.uuid()).max(MAX_NOTES).safeParse(noteIds);
  if (!parsed.success) return fail(t.unexpected);
  return update(appointmentId, { note_ids: parsed.data });
}

async function update(appointmentId: string, changes: Record<string, string | string[] | null>): Promise<VisitResult> {
  if (!z.uuid().safeParse(appointmentId).success) return fail(t.gone);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_appointment", { p_appointment_id: appointmentId, p_input: changes });
  if (error) return problemOf(error.code, t.gone);
  refresh();
  return { ok: true };
}

/** Quita la cita de los pendientes; `missed` si su día ya llegó y no fueron. */
export async function cancelAppointment(appointmentId: string, missed: boolean): Promise<VisitResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  if (!z.uuid().safeParse(appointmentId).success) return fail(t.gone);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("cancel_appointment", { p_appointment_id: appointmentId, p_missed: missed });
  if (error) return fail(error.code === "42501" || error.code === "55000" ? t.gone : t.unexpected);
  refresh();
  return { ok: true };
}

function refresh() {
  revalidatePath("/");
  revalidatePath("/agenda");
  revalidatePath("/veterinarios");
  revalidatePath("/mis-mascotas", "layout");
}
