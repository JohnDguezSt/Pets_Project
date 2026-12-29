import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "./supabase";

/** A quién llamar si su tutor no puede atender a la mascota. */
export type EmergencyContact = { name: string; relation: string | null; phone: string };

/** Los de una mascota, en orden. RLS solo los devuelve con un vínculo vigente. */
export async function listEmergencyContacts(animalId: string): Promise<EmergencyContact[]> {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animal_emergency_contacts")
    .select("name, relation, phone")
    .eq("animal_id", animalId)
    .order("position");
  if (error) throw new Error(`No se pudieron leer los contactos: ${error.code}`);
  return data;
}

/** Los de otra de sus mascotas activas, para no escribirlos dos veces; null si ninguna tiene. */
export async function contactsToReuse(exceptId: string): Promise<{ from: string; contacts: EmergencyContact[] } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .select("name, contacts:animal_emergency_contacts!inner(name, relation, phone, position)")
    .eq("status", "active")
    .neq("id", exceptId)
    .order("updated_at", { ascending: false })
    .limit(1);
  // Es solo una ayuda: sin ella, el formulario sigue igual.
  const pet = error ? undefined : data[0];
  if (!pet) return null;
  const contacts = pet.contacts.toSorted((a, b) => a.position - b.position).map(({ name, relation, phone }) => ({ name, relation, phone }));
  return { from: pet.name, contacts };
}
