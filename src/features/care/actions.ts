"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMessages } from "@/i18n";
import { getCurrentUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";

const t = getMessages().care;
/** null si salió bien, o el mensaje de error. */
type Result = Promise<string | null>;

const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const profile = z.object({ animalId: z.uuid(), traits: z.array(key).max(30), size: z.enum(["small", "medium", "large"]).nullable() });
const reply = z.object({ animalId: z.uuid(), item: key, answer: z.enum(["ask", "done", "declined"]).nullable() });

function finish(error: unknown): string | null {
  if (error) return t.failed;
  revalidatePath("/mis-mascotas", "layout");
  return null;
}

/** Cómo vive: reemplaza lo anterior. La base rechaza animales ajenos. */
export async function saveCareProfile(animalId: string, traits: readonly string[], size: string | null): Result {
  const input = profile.safeParse({ animalId, traits, size });
  if (!input.success || !(await getCurrentUser())) return t.failed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_care_profile", {
    p_animal_id: input.data.animalId,
    p_traits: input.data.traits,
    p_size: input.data.size ?? undefined,
  });
  return finish(error);
}

/** Responde a una sugerencia; `null` la regresa a la lista. */
export async function answerCare(animalId: string, item: string, answer: string | null): Result {
  const input = reply.safeParse({ animalId, item, answer });
  if (!input.success || !(await getCurrentUser())) return t.failed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("answer_care", {
    p_animal_id: input.data.animalId,
    p_item: input.data.item,
    p_answer: input.data.answer ?? undefined,
  });
  return finish(error);
}
