import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "./supabase";

export type Veterinarian = {
  id: string;
  name: string;
  clinic: string | null;
  phone: string | null;
  hours: string | null;
  address: string | null;
  emergencies: boolean;
  /** De qué mascotas es el habitual, también de las que ya no están. */
  animalIds: string[];
};

/** Los veterinarios que guardó la persona, por nombre. RLS solo devuelve los suyos. */
export const listMyVeterinarians = cache(async (): Promise<Veterinarian[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("veterinarians")
    .select("id, name, clinic, phone, hours, address, handles_emergencies, habitual:animal_veterinarians(animal_id)")
    .order("name");
  if (error) throw new Error(`No se pudieron leer los veterinarios: ${error.code}`);
  return data.map(({ handles_emergencies: emergencies, habitual, ...vet }) => ({
    ...vet,
    emergencies,
    animalIds: habitual.map((item) => item.animal_id),
  }));
});

/**
 * Recuerda el nombre que la persona escribió en una vacuna o un documento, para
 * sugerirlo después. Si falla no pasa nada: lo que registró ya se guardó.
 */
export async function rememberVeterinarian(name: unknown): Promise<void> {
  if (typeof name !== "string" || !name) return;
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("remember_veterinarian", { p_name: name });
}
