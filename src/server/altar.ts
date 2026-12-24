import "server-only";
import { type AltarDesign, parseAltar } from "@/domain/animals/altar";
import { createSupabaseServerClient } from "./supabase";

export type Altar = AltarDesign & { candlesLitAt: string | null };

/** El altar de un animal que falleció, o null si no se le ha puesto. RLS: solo su tutora. */
export async function getAltar(animalId: string): Promise<Altar | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animal_altars")
    .select("candles, flowers, toys, details, candles_lit_at")
    .eq("animal_id", animalId)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el altar: ${error.code}`);
  const design = data && parseAltar(data);
  return design ? { ...design, candlesLitAt: data.candles_lit_at } : null;
}
