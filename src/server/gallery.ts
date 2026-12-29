import "server-only";
import { z } from "zod";
import { type Milestone, milestoneSlug } from "@/domain/celebrations/celebrations";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import type { Database } from "./database.types";
import { photoUrl } from "./photos";
import { createSupabaseServerClient } from "./supabase";

export type GalleryPhoto = {
  id: string;
  /** Carpeta en el bucket: "<animal_id>/<id>". */
  path: string;
  milestone: Milestone | null;
  /** Elegida como portada de su festejo. */
  cover: boolean;
  /** Día en que se tomó (AAAA-MM-DD), o null si no se sabe. */
  takenOn: string | null;
  /** Día en que se agregó, en la zona de la persona. */
  addedOn: string;
  large: string;
  thumbnail: string;
  /** La foto completa, sin recortar. */
  full: string;
};

type Row = Pick<
  Database["public"]["Tables"]["animal_photos"]["Row"],
  "id" | "animal_id" | "milestone" | "milestone_number" | "milestone_cover" | "taken_on" | "created_at"
>;

const milestoneOf = (row: Pick<Row, "milestone" | "milestone_number">): Milestone | null =>
  row.milestone && row.milestone_number ? { kind: row.milestone, number: row.milestone_number } : null;

/** Fotos de un animal, la más reciente primero; las de su diario se ven allá. RLS: solo si hay un vínculo activo con él. */
export async function listPhotos(animalId: string, timeZone: string): Promise<GalleryPhoto[]> {
  // Un identificador mal escrito no es un error: la página dirá que no existe.
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animal_photos")
    .select("id, animal_id, milestone, milestone_number, milestone_cover, taken_on, created_at")
    .eq("animal_id", animalId)
    .eq("diary_only", false)
    .order("created_at", { ascending: false })
    .order("id");
  if (error) throw new Error(`No se pudieron leer las fotos: ${error.code}`);
  return data.map((row) => {
    const path = `${row.animal_id}/${row.id}`;
    return {
      id: row.id,
      path,
      milestone: milestoneOf(row),
      cover: row.milestone_cover,
      takenOn: row.taken_on,
      addedOn: toIsoDate(todayIn(timeZone, new Date(row.created_at))),
      large: photoUrl(path, "grande"),
      thumbnail: photoUrl(path, "miniatura"),
      full: photoUrl(path, "original"),
    };
  });
}

/** Festejos que ya tienen foto, como «<animal_id>:birthday-3». */
export async function listCelebratedMilestones(animalIds: string[]): Promise<Set<string>> {
  if (animalIds.length === 0) return new Set();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animal_photos")
    .select("animal_id, milestone, milestone_number")
    .in("animal_id", animalIds)
    .not("milestone", "is", null);
  if (error) throw new Error(`No se pudieron leer las fotos: ${error.code}`);
  return new Set(
    data.flatMap((row) => {
      const milestone = milestoneOf(row);
      return milestone ? [`${row.animal_id}:${milestoneSlug(milestone)}`] : [];
    }),
  );
}

export type NewPhoto = {
  milestone?: Milestone | null;
  /** Día en que se tomó (AAAA-MM-DD), si se sabe. */
  takenOn?: string | null;
  /** Dejarla como principal. */
  main?: boolean;
  /** Foto que se reencuadra: la nueva toma su lugar y su festejo. */
  replaces?: string | null;
};

/** `full`: el festejo ya tiene todas las fotos que caben. */
export type PhotoSaved = "saved" | "full" | "failed";
const saved = (error: { code: string } | null): PhotoSaved =>
  !error ? "saved" : error.code === "PT409" ? "full" : "failed";

/** Registra en la galería una foto ya subida ("<animal_id>/<foto_id>"). La base exige ser tutor. */
export async function addPhotoRow(photoPath: string, options: NewPhoto): Promise<PhotoSaved> {
  const [animalId, photoId] = photoPath.split("/") as [string, string];
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("add_animal_photo", {
    p_animal_id: animalId,
    p_photo_id: photoId,
    p_milestone: options.milestone?.kind,
    p_milestone_number: options.milestone?.number,
    p_taken_on: options.takenOn ?? undefined,
    p_main: options.main ?? false,
    p_replaces: options.replaces ?? undefined,
  });
  return saved(error);
}

/** Quita una foto de la galería; si era la principal, la más reciente toma su lugar. */
export async function deletePhotoRow(animalId: string, photoId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_animal_photo", { p_animal_id: animalId, p_photo_id: photoId });
  return !error;
}

/** Corrige el día en que se tomó una foto. La base exige ser tutor. */
export async function setPhotoDateRow(animalId: string, photoId: string, takenOn: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_photo_date", {
    p_animal_id: animalId,
    p_photo_id: photoId,
    p_taken_on: takenOn,
  });
  return !error;
}

/** Pone una foto de la galería en un festejo, o la quita de él (null) sin borrarla. La base exige ser tutor. */
export async function setPhotoMilestoneRow(
  animalId: string,
  photoId: string,
  milestone: Milestone | null,
): Promise<PhotoSaved> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_photo_milestone", {
    p_animal_id: animalId,
    p_photo_id: photoId,
    p_milestone: milestone?.kind,
    p_milestone_number: milestone?.number,
  });
  return saved(error);
}

/** Elige la portada de un festejo. La base exige ser tutor. */
export async function setPhotoCoverRow(animalId: string, photoId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_photo_cover", { p_animal_id: animalId, p_photo_id: photoId });
  return !error;
}

/** Elige la foto principal. Con la sesión: RLS y los permisos por columna deciden. */
export async function setMainPhoto(animalId: string, photoId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data: photo } = await supabase
    .from("animal_photos")
    .select("id")
    .eq("animal_id", animalId)
    .eq("id", photoId)
    .maybeSingle();
  if (!photo) return false;
  const { data, error } = await supabase
    .from("animals")
    .update({ photo_path: `${animalId}/${photo.id}` })
    .eq("id", animalId)
    .select("id");
  return !error && data.length > 0;
}
