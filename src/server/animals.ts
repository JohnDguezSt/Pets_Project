import "server-only";
import { cache } from "react";
import { z } from "zod";
import { FLOWERS, type Flower } from "@/domain/animals/altar";
import type { DatePrecision } from "@/domain/animals/age";
import { getMyAccount } from "./account";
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
  /** Color de la lista (domain/animals/color.ts). */
  color: string | null;
  /** A cuál se parece, si su raza no lo dice (domain/animals/character.ts). */
  looksLike: string | null;
};

export type AnimalDetail = AnimalSummary & {
  taxonId: string;
  /** Identificador de la especie en el catálogo («perro», «ave»…). */
  speciesSlug: string;
  /** Señas particulares. */
  marks: string | null;
  /** Lo que hay que saber para tratarla en el día a día. */
  handling: string | null;
  /** El texto libre de antes («Alergias y condiciones»), mientras no se pase a sus antecedentes. */
  alerts: string | null;
  /** Día en que su tutor dijo que no tiene ninguna afección, que él sepa (AAAA-MM-DD). */
  noConditionsOn: string | null;
  /** Número de microchip normalizado (sin espacios). */
  microchip: string | null;
  sterilized: Enums["tri_state"] | null;
  /** Carpeta de la foto en el bucket, o null. */
  photoPath: string | null;
  /** Instante de la última edición; identifica la versión de los datos. */
  updatedAt: string;
  /** Activa, en tu recuerdo (falleció) o adoptada («archived»). */
  status: Enums["animal_status"];
  /** Fecha y palabras de la despedida; todo opcional. */
  deceasedOn: string | null;
  deceasedPrecision: DatePrecision | null;
  farewellWords: string | null;
  /** Instante en que se marcó como adoptada. */
  archivedAt: string | null;
  /** La persona es su tutora vigente. */
  isTutor: boolean;
  /** Tutora de un animal activo: puede cambiar sus datos y registrar. */
  canEdit: boolean;
  /** Puede agregar fotos y documentos: también de quien falleció, no de quien está archivado. */
  canKeep: boolean;
};

/** Animal que ya no está en la lista: falleció o fue adoptado. */
export type PastAnimal = Pick<
  AnimalDetail,
  "id" | "name" | "sex" | "photoUrl" | "birthDate" | "birthDatePrecision" | "deceasedOn" | "deceasedPrecision"
> & {
  status: "deceased" | "archived";
  archivedAt: string | null;
  careGroup: string;
  photoLargeUrl: string | null;
  farewellWords: string | null;
  /** Las velas de su altar; null si no se le puso (es opcional) o si el altar no lleva. */
  candles: { count: number; litAt: string | null } | null;
  /** Las flores de su altar. */
  flowers: Flower | null;
};

/** Animal de la lista: su foto en miniatura y también en grande, para las tarjetas grandes. */
export type AnimalListItem = AnimalSummary & { photoLargeUrl: string | null; speciesSlug: string };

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
 * Una sola consulta por petición: la piden la página y el botón de registrar.
 */
export const listMyAnimals = cache(async (): Promise<AnimalListItem[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .select("id, name, birth_date, birth_date_precision, arrived_on, celebrate_months, taxon_certainty, sex, breed, color, looks_like, photo_path, taxon:taxa(slug, common_name_es, care_group)")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer los animales: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    speciesName: row.taxon.common_name_es,
    careGroup: row.taxon.care_group,
    speciesSlug: row.taxon.slug,
    speciesUncertain: row.taxon_certainty === "uncertain",
    birthDate: row.birth_date,
    birthDatePrecision: row.birth_date_precision,
    arrivedOn: row.arrived_on,
    celebrateMonths: row.celebrate_months,
    photoUrl: row.photo_path ? photoUrl(row.photo_path, "miniatura") : null,
    photoLargeUrl: row.photo_path ? photoUrl(row.photo_path, "grande") : null,
    sex: row.sex,
    breed: row.breed,
    color: row.color,
    looksLike: row.looks_like,
  }));
});

/** Cuántos ya no están (fallecieron o se archivaron). */
export async function countMyPastAnimals(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase.from("animals").select("id", { count: "exact", head: true }).neq("status", "active");
  if (error) throw new Error(`No se pudieron contar los animales: ${error.code}`);
  return count ?? 0;
}

/** Quienes ya no están: primero lo más reciente. */
export async function listMyPastAnimals(): Promise<PastAnimal[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animals")
    .select("id, name, sex, status, photo_path, birth_date, birth_date_precision, deceased_on, deceased_precision, farewell_words, archived_at, taxon:taxa(care_group), altar:animal_altars(candles, candles_lit_at, flowers)")
    .neq("status", "active")
    .order("archived_at", { ascending: false, nullsFirst: false })
    .order("deceased_on", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer los animales: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    sex: row.sex,
    status: row.status === "archived" ? "archived" : "deceased",
    photoUrl: row.photo_path ? photoUrl(row.photo_path, "miniatura") : null,
    birthDate: row.birth_date,
    birthDatePrecision: row.birth_date_precision,
    deceasedOn: row.deceased_on,
    deceasedPrecision: row.deceased_precision,
    archivedAt: row.archived_at,
    careGroup: row.taxon.care_group,
    photoLargeUrl: row.photo_path ? photoUrl(row.photo_path, "grande") : null,
    farewellWords: row.farewell_words,
    candles: row.altar && row.altar.candles > 0 ? { count: row.altar.candles, litAt: row.altar.candles_lit_at } : null,
    flowers: FLOWERS.find((flower) => flower === row.altar?.flowers) ?? null,
  }));
}

/**
 * Un animal visible para la persona, esté activo o no, o null si no existe o no es suyo: las
 * dos situaciones se ven igual para no revelar qué identificadores existen.
 */
export const getMyAnimal = cache(async (id: string): Promise<AnimalDetail | null> => {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const [animal, bond] = await Promise.all([
    supabase
      .from("animals")
      .select(
        "id, name, status, archived_at, deceased_on, deceased_precision, farewell_words, taxon_id, taxon_certainty, sex, sterilized, birth_date, birth_date_precision, arrived_on, celebrate_months, photo_path, updated_at, breed, color, looks_like, distinguishing_marks, handling_notes, health_alerts, no_conditions_on, microchip, taxon:taxa(slug, common_name_es, care_group)",
      )
      .eq("id", id)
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
  const isTutor = (bond.data?.length ?? 0) > 0;
  return {
    id: row.id,
    name: row.name,
    taxonId: row.taxon_id,
    speciesSlug: row.taxon.slug,
    breed: row.breed,
    color: row.color,
    looksLike: row.looks_like,
    marks: row.distinguishing_marks,
    handling: row.handling_notes,
    alerts: row.health_alerts,
    noConditionsOn: row.no_conditions_on,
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
    status: row.status,
    deceasedOn: row.deceased_on,
    deceasedPrecision: row.deceased_precision,
    farewellWords: row.farewell_words,
    archivedAt: row.archived_at,
    isTutor,
    canEdit: isTutor && row.status === "active",
    canKeep: isTutor && row.status !== "archived",
  };
});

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

/**
 * Zona horaria IANA de la persona, para calcular «hoy» y la edad.
 * Sin zona guardada se usa la de Ciudad de México (es-MX).
 */
export async function getMyTimeZone(userId: string): Promise<string> {
  return (await getMyAccount(userId))?.time_zone ?? "America/Mexico_City";
}

/** Identificador de la persona en `parties` (para decir «registrado por ti»). */
export async function getMyPartyId(userId: string): Promise<string | null> {
  return (await getMyAccount(userId))?.id ?? null;
}

/** Nombre con el que la persona quiere que la saludemos, si lo dio. */
export async function getMyDisplayName(userId: string): Promise<string | null> {
  return (await getMyAccount(userId))?.display_name ?? null;
}
