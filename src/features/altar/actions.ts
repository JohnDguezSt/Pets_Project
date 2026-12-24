"use server";

import { revalidatePath } from "next/cache";
import { getMessages } from "@/i18n";
import { getCurrentUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";
import { type AltarDesign, parseAltar } from "@/domain/animals/altar";

const failed = getMessages().altar.failed;
/** null si salió bien, o el mensaje de error. */
type Result = Promise<string | null>;

function finish(error: unknown): string | null {
  if (error) return failed;
  // También la repisa de «Recuerdos», que muestra sus velas.
  revalidatePath("/mis-mascotas", "layout");
  return null;
}

export async function saveAltar(animalId: string, design: AltarDesign): Result {
  const altar = parseAltar(design);
  if (!altar || !(await getCurrentUser())) return failed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_altar", {
    p_animal_id: animalId,
    p_candles: altar.candles,
    p_flowers: altar.flowers ?? undefined,
    p_toys: altar.toys,
    p_details: altar.details,
  });
  return finish(error);
}

export async function lightCandles(animalId: string): Result {
  if (!(await getCurrentUser())) return failed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("light_altar_candles", { p_animal_id: animalId });
  return finish(error);
}

export async function removeAltar(animalId: string): Result {
  if (!(await getCurrentUser())) return failed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("remove_altar", { p_animal_id: animalId });
  return finish(error);
}
