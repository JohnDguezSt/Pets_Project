import "server-only";
import { z } from "zod";
import { isSign, type Mood, type Sign } from "@/domain/diary/diary";
import { createSupabaseServerClient } from "./supabase";

export type DiaryEntry = {
  id: string;
  occurredAt: string;
  mood: Mood | null;
  signs: Sign[];
  note: string | null;
  /** Carpeta en el bucket: "<animal_id>/<id>". */
  photoPath: string | null;
};

/** Su diario, lo más reciente primero. RLS: solo si hay un vínculo activo con el animal. */
export async function listDiary(animalId: string, { limit, days }: { limit: number; days?: number }): Promise<DiaryEntry[]> {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("diary_entries")
    .select("id, occurred_at, mood, signs, note, photo_id")
    .eq("animal_id", animalId)
    .eq("status", "active");
  // Un día de más, por la zona horaria.
  if (days) query = query.gte("occurred_at", new Date(Date.now() - (days + 1) * 86_400_000).toISOString());
  const { data, error } = await query.order("occurred_at", { ascending: false }).order("id").limit(limit);
  if (error) throw new Error(`No se pudo leer el diario: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    occurredAt: row.occurred_at,
    mood: row.mood,
    signs: row.signs.filter(isSign),
    note: row.note,
    photoPath: row.photo_id && `${animalId}/${row.photo_id}`,
  }));
}

type EntryInput = { occurredAt?: string; mood: Mood | null; signs: readonly string[]; note: string | null; photoId: string | null };

/** Agrega (sin `id`) o corrige una entrada. Devuelve su identificador, o null si la base la rechazó. */
export async function saveDiaryRow(animalId: string, id: string | null, input: EntryInput): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("save_diary_entry", {
    p_animal_id: animalId,
    // La función acepta null; los tipos generados no lo dicen.
    p_id: id as string,
    p_input: {
      ...(input.occurredAt ? { occurred_at: input.occurredAt } : {}),
      mood: input.mood,
      signs: [...input.signs],
      note: input.note,
      photo_id: input.photoId,
    },
  });
  return error ? null : data;
}

/** Lo guardado de una entrada, también si ya se quitó. */
export async function getDiaryRow(animalId: string, id: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("diary_entries")
    .select("occurred_at, mood, signs, note, photo_id")
    .eq("animal_id", animalId)
    .eq("id", id)
    .maybeSingle();
  return data;
}

/** Quita una entrada: deja de verse, pero no se borra. */
export async function voidDiaryRow(id: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("void_diary_entry", { p_id: id });
  return !error;
}
