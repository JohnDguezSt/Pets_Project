import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { Database } from "./database.types";
import { createSupabaseServerClient } from "./supabase";

type Enums = Database["public"]["Enums"];
export type VisitReason = Enums["visit_reason"];

/** Una cita con el veterinario, tal como la anotó la persona. */
export type Appointment = {
  id: string;
  animalId: string;
  reason: VisitReason;
  detail: string | null;
  /** Día (AAAA-MM-DD) y hora («HH:MM») en la zona de la cita. */
  date: string;
  time: string | null;
  timeZone: string;
  veterinarianId: string | null;
  /** El nombre como se escribió: se conserva aunque se elimine al veterinario. */
  veterinarian: string | null;
  questions: string[];
  /** Las notas que la persona eligió llevar en la ficha. */
  noteIds: string[];
  status: Enums["appointment_status"];
  /** La consulta en la que terminó y la consulta de la que salió. */
  visitId: string | null;
  fromVisitId: string | null;
  /** Sube con cada cambio. */
  version: number;
};

const COLUMNS =
  "id, animal_id, reason, detail, scheduled_on, scheduled_time, time_zone, veterinarian_id, veterinarian_name, questions, note_ids, status, visit_id, from_visit_id, version";

type Row = Pick<
  Database["public"]["Tables"]["appointments"]["Row"],
  | "id"
  | "animal_id"
  | "reason"
  | "detail"
  | "scheduled_on"
  | "scheduled_time"
  | "time_zone"
  | "veterinarian_id"
  | "veterinarian_name"
  | "questions"
  | "note_ids"
  | "status"
  | "visit_id"
  | "from_visit_id"
  | "version"
>;

const toAppointment = (row: Row): Appointment => ({
  id: row.id,
  animalId: row.animal_id,
  reason: row.reason,
  detail: row.detail,
  date: row.scheduled_on,
  time: row.scheduled_time?.slice(0, 5) ?? null,
  timeZone: row.time_zone,
  veterinarianId: row.veterinarian_id,
  veterinarian: row.veterinarian_name,
  questions: row.questions,
  noteIds: row.note_ids,
  status: row.status,
  visitId: row.visit_id,
  fromVisitId: row.from_visit_id,
  version: row.version,
});

/** Las citas pendientes de todas las mascotas, también las que ya pasaron. RLS decide cuáles. */
export const listMyAppointments = cache(async (): Promise<Appointment[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(COLUMNS)
    .eq("status", "scheduled")
    .order("scheduled_on")
    .order("scheduled_time", { nullsFirst: true });
  if (error) throw new Error(`No se pudieron leer las citas: ${error.code}`);
  return data.map(toAppointment);
});

/** Una cita de ese animal; null si no existe o no es de la persona. */
export async function getAppointment(animalId: string, appointmentId: string): Promise<Appointment | null> {
  if (![animalId, appointmentId].every((id) => z.uuid().safeParse(id).success)) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(COLUMNS)
    .eq("id", appointmentId)
    .eq("animal_id", animalId)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer la cita: ${error.code}`);
  return data && toAppointment(data);
}
