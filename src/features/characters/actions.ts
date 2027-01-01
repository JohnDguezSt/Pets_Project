"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAnyLook } from "@/domain/animals/character";
import { isPetColor } from "@/domain/animals/color";
import { getCurrentUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";

const looks = z.union([z.strictObject({ color: z.string().refine(isPetColor) }), z.strictObject({ look: z.string().refine(isAnyLook) })]);

/**
 * Guarda el color o a cuál se parece, desde Mis mascotas. Los permisos por
 * columna y la política animals_update_tutor deciden: si no es su tutora, no
 * cambia ninguna fila.
 */
export async function saveLooks(animalId: string, change: { color: string } | { look: string }): Promise<boolean> {
  const id = z.uuid().safeParse(animalId);
  const input = looks.safeParse(change);
  if (!id.success || !input.success || !(await getCurrentUser())) return false;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .update("color" in input.data ? { color: input.data.color } : { looks_like: input.data.look })
    .eq("id", id.data)
    .eq("status", "active")
    .select("id");
  if (error || data.length === 0) return false;
  revalidatePath("/", "layout");
  return true;
}
