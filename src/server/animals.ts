import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { DatePrecision } from "@/domain/animals/age";
import type { Database } from "./database.types";
import { photoUrl } from "./photos";
import { createSupabaseServerClient } from "./supabase";

type Enums = Database["public"]["Enums"];

export type AnimalSummary = {
  id: string;
  name: string;
  speciesName: string;
  /** Grupo de cuidado de la especie (perros, gatos…): elige el icono. */
  careGroup: string;
  speciesUncertain: boolean;
  birthDate: string | null;
  birthDatePrecision: DatePrecision | null;
  /** Día en que llegó a casa (AAAA-MM-DD), o null. */
  arrivedOn: string | null;
  /** Festejar cada mes durante su primer año. */
  celebrateMonths: boolean;
  /** Dirección de la foto (miniatura en la lista, grande en el perfil), o null. */
  photoUrl: string | null;
  sex: Enums["animal_sex"] | null;
  breed: string | null;
};

export type AnimalDetail = AnimalSummary & {
  taxonId: string;
  /** Identificador de la especie en el catálogo («perro», «ave»…). */
  speciesSlug: string;
  /** Señas particulares. */
  marks: string | null;
  /** Alergias y condiciones; null es «sin registrar», nunca «ninguna». */
  alerts: string | null;
  /** Número de microchip normalizado (sin espacios). */
  microchip: string | null;
  sterilized: Enums["tri_state"] | null;
  /** Carpeta de la foto en el bucket, o null. */
  photoPath: string | null;
  /** Instante de la última edición; identifica la versión de los datos. */
  updatedAt: string;
  /** La persona tiene un vínculo de tutor activo: puede editar. */
  canEdit: boolean;
};

/** Animal de la lista: su foto en miniatura y también en grande, para las tarjetas grandes. */
export type AnimalListItem = AnimalSummary & { photoLargeUrl: string | null };

export type TaxonOption = { id: string; slug: string; name: string };

export type SpeciesCatalog = {
  /** Botones rápidos, en el orden del catálogo. */
  quickPicks: TaxonOption[];
  /** Todas las demás opciones, agrupadas por grupo de cuidado. */
  groups: { slug: string; name: string; taxa: TaxonOption[] }[];
};

/**
 * Animales activos de la persona. No filtra por persona aquí: RLS solo
 * devuelve animales con un vínculo activo suyo (política animals_select_bonded).
 */
export async function listMyAnimals(): Promise<AnimalListItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .select("id, name, birth_date, birth_date_precision, arrived_on, celebrate_months, taxon_certainty, sex, breed, photo_path, taxon:taxa(common_name_es, care_group)")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer los animales: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    speciesName: row.taxon.common_name_es,
    careGroup: row.taxon.care_group,
    speciesUncertain: row.taxon_certainty === "uncertain",
    birthDate: row.birth_date,
    birthDatePrecision: row.birth_date_precision,
    arrivedOn: row.arrived_on,
    celebrateMonths: row.celebrate_months,
    photoUrl: row.photo_path ? photoUrl(row.photo_path, "miniatura") : null,
    photoLargeUrl: row.photo_path ? photoUrl(row.photo_path, "grande") : null,
    sex: row.sex,
    breed: row.breed,
  }));
}

/**
 * Un animal visible para la persona, o null si no existe o no es suyo: las
 * dos situaciones se ven igual para no revelar qué identificadores existen.
 */
export async function getMyAnimal(id: string): Promise<AnimalDetail | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const [animal, bond] = await Promise.all([
    supabase
      .from("animals")
      .select(
        "id, name, taxon_id, taxon_certainty, sex, sterilized, birth_date, birth_date_precision, arrived_on, celebrate_months, photo_path, updated_at, breed, distinguishing_marks, health_alerts, microchip, taxon:taxa(slug, common_name_es, care_group)",
      )
      .eq("id", id)
      .eq("status", "active")
      .maybeSingle(),
    // RLS de bonds: cada persona solo ve los suyos.
    supabase
      .from("bonds")
      .select("id")
      .eq("animal_id", id)
      .eq("kind", "tutor")
      .eq("status", "active")
      .limit(1),
  ]);
  if (animal.error) throw new Error(`No se pudo leer el animal: ${animal.error.code}`);
  if (!animal.data) return null;
  const row = animal.data;
  return {
    id: row.id,
    name: row.name,
    taxonId: row.taxon_id,
    speciesSlug: row.taxon.slug,
    breed: row.breed,
    marks: row.distinguishing_marks,
    alerts: row.health_alerts,
    microchip: row.microchip,
    speciesName: row.taxon.common_name_es,
    careGroup: row.taxon.care_group,
    speciesUncertain: row.taxon_certainty === "uncertain",
    sex: row.sex,
    sterilized: row.sterilized,
    birthDate: row.birth_date,
    birthDatePrecision: row.birth_date_precision,
    arrivedOn: row.arrived_on,
    celebrateMonths: row.celebrate_months,
    photoPath: row.photo_path,
    photoUrl: row.photo_path ? photoUrl(row.photo_path, "grande") : null,
    updatedAt: row.updated_at,
    canEdit: (bond.data?.length ?? 0) > 0,
  };
}

/**
 * Nombre de otro animal de la persona con ese microchip, o null. RLS limita la
 * búsqueda a los suyos: nunca revela si otra cuenta ya registró el número.
 */
export async function findMyAnimalByMicrochip(microchip: string, exceptId?: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  let query = supabase.from("animals").select("name").eq("microchip", microchip).eq("status", "active");
  if (exceptId) query = query.neq("id", exceptId);
  const { data } = await query.limit(1);
  return data?.[0]?.name ?? null;
}

/** Catálogo de especies para el formulario de alta. */
export async function getSpeciesCatalog(): Promise<SpeciesCatalog> {
  const supabase = await createSupabaseServerClient();
  const [groups, taxa] = await Promise.all([
    supabase.from("care_groups").select("slug, name_es").order("sort_order"),
    supabase.from("taxa").select("id, slug, common_name_es, care_group, is_quick_pick").order("sort_order"),
  ]);
  if (groups.error) throw new Error(`No se pudo leer el catálogo: ${groups.error.code}`);
  if (taxa.error) throw new Error(`No se pudo leer el catálogo: ${taxa.error.code}`);

  const option = (t: (typeof taxa.data)[number]): TaxonOption => ({ id: t.id, slug: t.slug, name: t.common_name_es });
  return {
    quickPicks: taxa.data.filter((t) => t.is_quick_pick).map(option),
    groups: groups.data
      .map((g) => ({
        slug: g.slug,
        name: g.name_es,
        taxa: taxa.data.filter((t) => !t.is_quick_pick && t.care_group === g.slug).map(option),
      }))
      .filter((g) => g.taxa.length > 0),
  };
}

/** Datos de la persona que usa la interfaz: una sola consulta por petición. */
const getMyParty = cache(async (userId: string) => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("parties")
    .select("id, display_name, time_zone")
    .eq("user_id", userId)
    .maybeSingle();
  return data;
});

/**
 * Zona horaria IANA de la persona, para calcular «hoy» y la edad.
 * Sin zona guardada se usa la de Ciudad de México (es-MX).
 */
export async function getMyTimeZone(userId: string): Promise<string> {
  return (await getMyParty(userId))?.time_zone ?? "America/Mexico_City";
}

/** Identificador de la persona en `parties` (para decir «registrado por ti»). */
export async function getMyPartyId(userId: string): Promise<string | null> {
  return (await getMyParty(userId))?.id ?? null;
}

/** Nombre con el que la persona quiere que la saludemos, si lo dio. */
export async function getMyDisplayName(userId: string): Promise<string | null> {
  return (await getMyParty(userId))?.display_name ?? null;
}
