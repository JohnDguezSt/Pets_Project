import "server-only";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import type { Database } from "./database.types";
import type { ProcessedPhoto } from "./photo-processing";
import { createSupabaseServerClient } from "./supabase";

export const PARTY_PHOTO_BUCKET = "party-photos";
/** Tamaños que se guardan de la foto de la persona. */
export const PARTY_PHOTO_SIZES = ["grande", "miniatura"] as const;
export type PartyPhotoSize = (typeof PARTY_PHOTO_SIZES)[number];

/** Datos de la persona que usa la interfaz (`parties`): una sola consulta por petición. */
export const getMyAccount = cache(async (userId: string) => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("parties")
    .select("id, display_name, time_zone, photo_path, show_celebrations, show_remembrances, color_theme, show_animations")
    .eq("user_id", userId)
    .maybeSingle();
  return data;
});

type AccountChanges = Pick<
  Database["public"]["Tables"]["parties"]["Update"],
  "display_name" | "time_zone" | "photo_path" | "show_celebrations" | "show_remembrances" | "color_theme" | "show_animations"
>;

/** Guarda cambios en la propia fila; la política `parties_update_own` impide tocar otra. */
export async function updateMyAccount(userId: string, changes: AccountChanges): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("parties").update(changes).eq("user_id", userId).select("id");
  return !error && data.length === 1;
}

/** Dirección fija de la foto de la persona en la app (ver src/app/fotos/cuenta). */
export function partyPhotoUrl(photoPath: string, size: PartyPhotoSize): string {
  return `/fotos/cuenta/${photoPath}/${size}.webp`;
}

const files = (photoPath: string) => PARTY_PHOTO_SIZES.map((size) => `${photoPath}/${size}.webp`);

/** Sube la foto con la sesión de la persona. Devuelve su carpeta nueva o null si Storage la rechazó. */
export async function uploadPartyPhoto(partyId: string, photo: ProcessedPhoto<PartyPhotoSize>): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const photoPath = `${partyId}/${randomUUID()}`;
  const results = await Promise.all(
    PARTY_PHOTO_SIZES.map((size) =>
      supabase.storage
        .from(PARTY_PHOTO_BUCKET)
        .upload(`${photoPath}/${size}.webp`, photo[size], { contentType: "image/webp", upsert: false }),
    ),
  );
  if (results.some((result) => result.error)) {
    await removePartyPhotoFiles(photoPath);
    return null;
  }
  return photoPath;
}

/** Borra los archivos de una foto. Si falla, quedan huérfanos pero privados. */
export async function removePartyPhotoFiles(photoPath: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.storage.from(PARTY_PHOTO_BUCKET).remove(files(photoPath));
}
