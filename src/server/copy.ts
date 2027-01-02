import "server-only";
import type { DocumentSheet } from "./documents";
import { createSupabaseServerClient } from "./supabase";

/** La API entrega como mucho 1000 filas por consulta. */
const PAGE = 1000;

async function all<Row>(
  what: string,
  page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { code: string } | null }>,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error || !data) throw new Error(`No se pudo leer ${what}: ${error?.code}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/**
 * Todo lo que guarda la persona, para su copia. No filtra por persona: RLS
 * solo devuelve lo de los animales con un vínculo vigente suyo.
 */
export async function readMyData() {
  const db = await createSupabaseServerClient();
  const [animals, records, treatments, doses, photos, documents, vets, visits, conditions, contacts, diary, feeding, routines, walks, meals, chores] = await Promise.all([
    all("tus mascotas", (from, to) =>
      db
        .from("animals")
        .select(
          "id, name, status, sex, sterilized, breed, color, looks_like, distinguishing_marks, handling_notes, health_alerts, no_conditions_on, microchip, birth_date, birth_date_precision, arrived_on, deceased_on, deceased_precision, farewell_words, archived_at, taxon:taxa(slug, common_name_es, care_group)",
        )
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    all("el expediente", (from, to) =>
      db
        .from("health_records")
        .select(
          "id, animal_id, kind, occurred_on, occurred_precision, note, status, vaccine:health_record_vaccines(vaccine_name, next_due_on, next_due_suggested, administered_by, components), weight:health_record_weights(value, unit, method), visit:health_record_visits(reason, detail, attended_by, instructions, questions, answers), parasite:health_record_parasites(form, product, lasts, targets:health_record_protections(target, next_due_on, next_due_suggested))",
        )
        .order("occurred_on", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("los tratamientos", (from, to) =>
      db
        .from("treatments")
        .select(
          "id, animal_id, medication, instructions, prescribed_by, dose_amount, dose_unit, dose_unit_other, route, schedule, interval_hours, times, weekdays, starts_at_local, ends_before_local, duration_days, time_zone, status",
        )
        .order("starts_at_local", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("las tomas", (from, to) =>
      db
        .from("treatment_doses")
        .select("id, animal_id, treatment_id, scheduled_at, status, extra, given_at, skip_reason, note")
        .order("scheduled_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("las fotos", (from, to) =>
      db
        .from("animal_photos")
        .select("id, animal_id, milestone, milestone_number, taken_on, created_at")
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    all("los documentos", (from, to) =>
      db
        .from("animal_documents")
        .select(
          "id, animal_id, kind, title, issued_on, issued_precision, provider, created_at, files:animal_document_files(id, is_pdf, bytes, position, created_at)",
        )
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    all("tus veterinarios", (from, to) =>
      db
        .from("veterinarians")
        .select("name, clinic, phone, hours, address, handles_emergencies, habitual:animal_veterinarians(animal_id)")
        .order("name")
        .order("id")
        .range(from, to),
    ),
    all("las citas", (from, to) =>
      db
        .from("appointments")
        .select("animal_id, reason, detail, scheduled_on, scheduled_time, veterinarian_name, questions, status")
        .order("scheduled_on", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("los antecedentes", (from, to) =>
      db
        .from("animal_conditions")
        .select(
          "id, animal_id, kind, name, suspected, resolved, on_medication, since_on, since_precision, veterinarian_name, note, status",
        )
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    all("los contactos de emergencia", (from, to) =>
      db
        .from("animal_emergency_contacts")
        .select("animal_id, position, name, relation, phone")
        .order("animal_id")
        .order("position")
        .range(from, to),
    ),
    all("su diario", (from, to) =>
      db
        .from("diary_entries")
        .select("animal_id, occurred_at, mood, signs, note, photo_id, status")
        .order("occurred_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("lo que comen", (from, to) =>
      db
        .from("feeding_plans")
        .select("animal_id, kind, mixed_with, food, portion, times, remind, by_vet, avoid, started_on, ended_on, change_reason, status")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("sus rutinas", (from, to) =>
      db
        .from("routines")
        .select("kind, name, schedule, weekdays, every_count, every_unit, starts_on, at_times, remind, last_done_on, status, animals:routine_animals(animal_id)")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("sus paseos", (from, to) =>
      db
        .from("walks")
        .select("started_at, duration_seconds, status, animals:walk_animals(animal_id)")
        .order("started_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    all("las comidas dadas", (from, to) =>
      db
        .from("feeding_marks")
        .select("day, at_time, plan:feeding_plans!inner(animal_id, food)")
        .order("day", { ascending: false })
        .order("plan_id")
        .order("at_time")
        .range(from, to),
    ),
    all("las rutinas hechas", (from, to) =>
      db
        .from("routine_marks")
        .select("day, moment, routine:routines!inner(kind, name, animals:routine_animals(animal_id))")
        .order("day", { ascending: false })
        .order("routine_id")
        .order("moment")
        .range(from, to),
    ),
  ]);
  return {
    animals,
    meals,
    chores,
    diary,
    feeding,
    routines,
    walks,
    records,
    vets,
    conditions,
    contacts,
    visits,
    treatments,
    doses,
    photos,
    documents: documents.map(({ files, ...row }) => ({
      ...row,
      sheets: files
        .toSorted((a, b) => a.position - b.position)
        .map((file): DocumentSheet => ({ id: file.id, isPdf: file.is_pdf, bytes: file.bytes, createdAt: file.created_at })),
    })),
  };
}

export type MyData = Awaited<ReturnType<typeof readMyData>>;

export type StoredFile = { bucket: string; path: string; bytes: number };

/** Archivos de la persona y de sus animales, con su tamaño. */
export async function listMyFiles(): Promise<StoredFile[]> {
  const db = await createSupabaseServerClient();
  return all("tus archivos", (from, to) => db.rpc("my_storage_files").range(from, to));
}

/** Cuánto hay de cada cosa. */
export async function countMyData(): Promise<{ pets: number; past: number; photos: number; documents: number; records: number }> {
  const db = await createSupabaseServerClient();
  const head = { count: "exact", head: true } as const;
  const results = await Promise.all([
    db.from("animals").select("id", head),
    db.from("animals").select("id", head).neq("status", "active"),
    db.from("animal_photos").select("id", head),
    db.from("animal_documents").select("id", head),
    db.from("health_records").select("id", head),
    db.from("treatments").select("id", head),
  ]);
  const [pets = 0, past = 0, photos = 0, documents = 0, health = 0, treatments = 0] = results.map(({ count, error }) => {
    if (error) throw new Error(`No se pudo contar lo guardado: ${error.code}`);
    return count ?? 0;
  });
  return { pets, past, photos, documents, records: health + treatments };
}
