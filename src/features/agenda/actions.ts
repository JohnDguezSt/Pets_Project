"use server";

import { parasiteTargets } from "@/domain/parasites/parasites";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMessages } from "@/i18n";
import { getCurrentUser } from "@/server/auth";
import type { Database } from "@/server/database.types";
import { createSupabaseServerClient } from "@/server/supabase";
import { givenInstant } from "./zoned";

type Enums = Database["public"]["Enums"];
const t = getMessages().agenda;

export type DoseResult =
  | { ok: true; id: string }
  | { ok: false; already: { status: Enums["dose_status"]; givenAt: string | null } }
  | { ok: false; message: string };

const reasons = ["refused", "forgot", "vomited", "other"] as const;
const uuid = z.uuid();
const note = z.string().trim().max(500).optional();

export type ReminderAction = "read" | "unread" | "snooze" | "unsnooze" | "archive" | "dismiss" | "restore";

const reminderInput = z.object({
  action: z.enum(["read", "unread", "snooze", "unsnooze", "archive", "dismiss", "restore"]),
  doseIds: z.array(z.uuid()).min(1).max(100).optional(),
  recordId: z.uuid().optional(),
  targets: z.array(z.enum(parasiteTargets)).min(1).optional(),
  until: z.iso.datetime().optional(),
});

/**
 * Qué hace la persona con un aviso: leerlo, posponerlo, archivarlo o quitarlo.
 * Nunca cambia la toma, la vacuna ni el tratamiento. Devuelve el error, si hubo.
 */
export async function setReminder(input: {
  action: ReminderAction;
  doseIds?: string[];
  recordId?: string;
  /** Contra qué protege, si es de desparasitación. */
  targets?: string[];
  until?: string;
}): Promise<{ error: string | null }> {
  const parsed = reminderInput.safeParse(input);
  if (!parsed.success || !(await getCurrentUser())) return { error: t.errors.unexpected };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_reminder", {
    p_action: parsed.data.action,
    p_dose_ids: parsed.data.doseIds,
    p_record_id: parsed.data.recordId,
    p_until: parsed.data.until,
    p_targets: parsed.data.targets,
  });
  if (error) return { error: t.errors.unexpected };
  revalidatePath("/agenda");
  revalidatePath("/");
  return { error: null };
}

/** «Terminar el tratamiento» desde un recordatorio: cancela las tomas que faltan y conserva el historial. */
export async function endTreatment(treatmentId: string): Promise<{ error: string | null }> {
  if (!uuid.safeParse(treatmentId).success || !(await getCurrentUser())) return { error: t.errors.unexpected };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("finish_treatment", { p_treatment_id: treatmentId });
  if (error) return { error: error.code === "55000" ? t.errors.notActive : t.errors.unexpected };
  refresh();
  return { error: null };
}

function failure(error: { code?: string; message?: string; details?: string | null }): DoseResult {
  if (error.code === "PT409") {
    try {
      const detail = JSON.parse(error.details ?? "{}") as { status?: Enums["dose_status"]; given_at?: string | null };
      return { ok: false, already: { status: detail.status ?? "given", givenAt: detail.given_at ?? null } };
    } catch {
      return { ok: false, already: { status: "given", givenAt: null } };
    }
  }
  if (error.code === "42501") return { ok: false, message: t.errors.notAllowed };
  if (error.code === "55000") return { ok: false, message: t.errors.notActive };
  if (error.code === "22008") return { ok: false, message: t.errors.time };
  return { ok: false, message: t.errors.unexpected };
}

function refresh() {
  revalidatePath("/agenda");
  revalidatePath("/mis-mascotas", "layout");
  revalidatePath("/");
}

/** La hora que dijo la persona y la toma a la que se refiere: el día se deduce de las dos. */
export type GivenTime = { date: string; scheduled: string; timeZone: string; time: string };
const givenTime = z.object({ date: z.iso.date(), scheduled: z.string().regex(/^\d{2}:\d{2}$/), timeZone: z.string().min(1).max(64), time: z.string().regex(/^\d{2}:\d{2}$/) });

/** El instante en UTC, o null si la hora no se entiende. */
function readGiven(input: GivenTime | undefined): string | null {
  const parsed = givenTime.safeParse(input);
  if (!parsed.success) return null;
  const { date, scheduled, timeZone, time } = parsed.data;
  try {
    return givenInstant({ date, time: scheduled, timeZone }, time, new Date());
  } catch {
    return null;
  }
}

/** «Administrada» (ahora, o a la hora `given`) u «Omitir» (motivo y nota opcionales); `extra` tras confirmar. */
export async function markDose(input: {
  doseId: string;
  status: "given" | "skipped";
  skipReason?: string | null;
  note?: string;
  given?: GivenTime;
  extra?: boolean;
}): Promise<DoseResult> {
  if (!(await getCurrentUser())) return { ok: false, message: t.errors.notAllowed };
  if (!uuid.safeParse(input.doseId).success) return { ok: false, message: t.errors.unexpected };
  const givenAt = input.given ? readGiven(input.given) : undefined;
  if (givenAt === null) return { ok: false, message: t.errors.time };
  const reason = reasons.find((item) => item === input.skipReason) ?? null;
  const cleanNote = note.safeParse(input.note);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("mark_dose", {
    p_dose_id: input.doseId,
    p_status: input.status,
    p_given_at: input.status === "given" ? givenAt : undefined,
    p_skip_reason: input.status === "skipped" ? (reason ?? undefined) : undefined,
    p_note: cleanNote.success && cleanNote.data ? cleanNote.data : undefined,
    p_extra: input.extra ?? false,
  });
  if (error) return failure(error);
  refresh();
  return { ok: true, id: data };
}

/**
 * «Corregir» o «Deshacer» (status «pending»). La hora llega como hora local
 * de la persona y se convierte con la zona del tratamiento (`readGiven`).
 */
export async function correctDose(input: {
  doseId: string;
  status: "pending" | "given" | "skipped";
  given?: GivenTime;
  skipReason?: string | null;
  note?: string;
}): Promise<DoseResult> {
  if (!(await getCurrentUser())) return { ok: false, message: t.errors.notAllowed };
  if (!uuid.safeParse(input.doseId).success) return { ok: false, message: t.errors.unexpected };
  const givenAt = input.status === "given" ? readGiven(input.given) : undefined;
  if (givenAt === null) return { ok: false, message: t.errors.time };
  const reason = reasons.find((item) => item === input.skipReason) ?? null;
  const cleanNote = note.safeParse(input.note);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("correct_dose", {
    p_dose_id: input.doseId,
    p_status: input.status,
    p_given_at: givenAt,
    p_skip_reason: input.status === "skipped" ? (reason ?? undefined) : undefined,
    p_note: cleanNote.success && cleanNote.data ? cleanNote.data : undefined,
  });
  if (error) return failure(error);
  refresh();
  return { ok: true, id: input.doseId };
}
