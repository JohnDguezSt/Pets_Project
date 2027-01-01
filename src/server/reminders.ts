import "server-only";
import { parasiteStateKey } from "@/domain/parasites/parasites";
import { createSupabaseServerClient } from "./supabase";

/** Lo que la persona hizo con un aviso (RLS solo devuelve los suyos). */
export type ReminderState = {
  read: boolean;
  snoozedUntil: string | null;
  archived: boolean;
  dismissed: boolean;
};

/** Avisos con algún cambio, por toma y por vacuna (con la fecha a la que se refiere). */
export type ReminderStates = {
  doses: Map<string, ReminderState>;
  /** Las de desparasitación, por registro y por lo que protege: ver `parasiteStateKey`. */
  vaccines: Map<string, ReminderState & { dueOn: string }>;
};

const fields = "read_at, snoozed_until, archived_at, dismissed_at";

type Row = { read_at: string | null; snoozed_until: string | null; archived_at: string | null; dismissed_at: string | null };

const toState = (row: Row): ReminderState => ({
  read: row.read_at !== null,
  snoozedUntil: row.snoozed_until,
  archived: row.archived_at !== null,
  dismissed: row.dismissed_at !== null,
});

/** De las tomas, solo las programadas desde `fromIso`: lo anterior ya no se muestra. */
export async function listReminderStates(fromIso: string): Promise<ReminderStates> {
  const supabase = await createSupabaseServerClient();
  const [doses, vaccines] = await Promise.all([
    supabase
      .from("reminder_states")
      .select(`dose_id, ${fields}, dose:treatment_doses!inner(scheduled_at)`)
      .gte("dose.scheduled_at", fromIso)
      .order("updated_at", { ascending: false }),
    supabase.from("reminder_states").select(`record_id, target, due_on, ${fields}`).not("record_id", "is", null).order("updated_at", { ascending: false }),
  ]);
  const error = doses.error ?? vaccines.error;
  if (error) throw new Error(`No se pudieron leer los avisos: ${error.code}`);
  return {
    doses: new Map(doses.data!.map((row) => [row.dose_id!, toState(row)])),
    vaccines: new Map(vaccines.data!.map((row) => [row.target ? parasiteStateKey(row.record_id!, row.target) : row.record_id!, { ...toState(row), dueOn: row.due_on! }])),
  };
}
