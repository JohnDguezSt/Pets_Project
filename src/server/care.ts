import "server-only";
import { cache } from "react";
import { z } from "zod";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import type { DogSize, Trait } from "@/domain/care/catalog";
import type { CareState } from "@/domain/care/suggest";
import { createSupabaseServerClient } from "./supabase";

/**
 * Cómo vive un animal y lo que se respondió a cada sugerencia. RLS: solo su
 * tutora. `null` si no se pudo leer: es una ayuda, y no debe tirar el perfil.
 */
export const getCareState = cache(async (animalId: string, timeZone: string): Promise<CareState | null> => {
  if (!z.uuid().safeParse(animalId).success) return { traits: [], size: null, answers: {} };
  const supabase = await createSupabaseServerClient();
  const [profile, answers] = await Promise.all([
    supabase.from("animal_care_profiles").select("traits, size").eq("animal_id", animalId).maybeSingle(),
    supabase.from("animal_care_answers").select("item, answer, answered_at").eq("animal_id", animalId),
  ]);
  const error = profile.error ?? answers.error;
  if (error) {
    console.error(`No se pudieron leer las sugerencias: ${error.code}`);
    return null;
  }
  return {
    traits: (profile.data?.traits ?? []) as Trait[],
    size: (profile.data?.size ?? null) as DogSize | null,
    answers: Object.fromEntries(
      (answers.data ?? []).map(({ item, answer, answered_at }) => [item, { answer, on: toIsoDate(todayIn(timeZone, new Date(answered_at))) }]),
    ),
  };
});
