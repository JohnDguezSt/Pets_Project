import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { DatePrecision } from "@/domain/animals/age";
import type { DocumentKind, Usage } from "@/domain/documents/documents";
import { createSupabaseServerClient } from "./supabase";

export const DOCUMENT_BUCKET = "animal-documents";
/** Archivos posibles de una hoja (los fija la política del bucket). */
export const SHEET_FILES = ["hoja.webp", "miniatura.webp", "archivo.pdf"] as const;
export type SheetFile = (typeof SHEET_FILES)[number];

export type DocumentSheet = { id: string; isPdf: boolean; bytes: number; createdAt: string };
export type AnimalDocument = {
  id: string;
  animalId: string;
  kind: DocumentKind;
  title: string | null;
  issuedOn: string | null;
  precision: DatePrecision | null;
  provider: string | null;
  recordId: string | null;
  treatmentId: string | null;
  createdAt: string;
  updatedAt: string;
  sheets: DocumentSheet[];
};

export const sheetUrl = (animalId: string, sheetId: string, file: SheetFile) => `/documentos/${animalId}/${sheetId}/${file}`;

const COLUMNS =
  "id, animal_id, kind, title, issued_on, issued_precision, provider, record_id, treatment_id, created_at, updated_at, files:animal_document_files(id, is_pdf, bytes, position, created_at)";

/** Documentos de un animal, del más reciente al más antiguo. RLS: solo su tutor vigente. */
export async function listDocuments(animalId: string): Promise<AnimalDocument[]> {
  if (!z.uuid().safeParse(animalId).success) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("animal_documents")
    .select(COLUMNS)
    .eq("animal_id", animalId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer los documentos: ${error.code}`);
  const dayOf = (item: AnimalDocument) => item.issuedOn ?? item.createdAt.slice(0, 10);
  return data
    .map((row) => ({
      id: row.id,
      animalId: row.animal_id,
      kind: row.kind,
      title: row.title,
      issuedOn: row.issued_on,
      precision: row.issued_precision,
      provider: row.provider,
      recordId: row.record_id,
      treatmentId: row.treatment_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      sheets: row.files
        .toSorted((a, b) => a.position - b.position)
        .map((file) => ({ id: file.id, isPdf: file.is_pdf, bytes: file.bytes, createdAt: file.created_at })),
    }))
    .toSorted((a, b) => dayOf(b).localeCompare(dayOf(a)));
}

/** Espacio de documentos usado y disponible de la persona de la sesión. */
export async function getDocumentUsage(): Promise<Usage> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("document_usage").single();
  if (error) throw new Error(`No se pudo leer el espacio: ${error.code}`);
  return { used: data.used_bytes, limit: data.limit_bytes };
}

/** Sube una hoja (foto y miniatura, o PDF) con la sesión de la persona. Devuelve su identificador o null. */
export async function uploadSheet(animalId: string, files: Partial<Record<SheetFile, Buffer>>): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const id = randomUUID();
  const results = await Promise.all(
    Object.entries(files).map(([name, bytes]) =>
      supabase.storage.from(DOCUMENT_BUCKET).upload(`${animalId}/${id}/${name}`, bytes, {
        contentType: name.endsWith(".pdf") ? "application/pdf" : "image/webp",
        upsert: false,
      }),
    ),
  );
  if (results.some((result) => result.error)) {
    await removeSheetFiles(animalId, [id]);
    return null;
  }
  return id;
}

/** Borra los archivos de esas hojas; los que no existen se ignoran. */
export async function removeSheetFiles(animalId: string, sheetIds: readonly string[]): Promise<void> {
  if (sheetIds.length === 0) return;
  const supabase = await createSupabaseServerClient();
  await supabase.storage
    .from(DOCUMENT_BUCKET)
    .remove(sheetIds.flatMap((id) => SHEET_FILES.map((name) => `${animalId}/${id}/${name}`)));
}

/** Bytes de un archivo, con la sesión de la persona; null si no puede verlo o no existe. */
export async function downloadSheet(animalId: string, sheetId: string, file: SheetFile): Promise<Blob | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(DOCUMENT_BUCKET).download(`${animalId}/${sheetId}/${file}`);
  return error ? null : data;
}

/** Tiempo para terminar de guardar antes de dar por abandonada una hoja subida. */
const ABANDONED_MS = 60 * 60 * 1000;

/** Borra las hojas que se subieron y nunca se guardaron en un documento: ocupan espacio de la persona. */
export async function removeAbandonedSheets(animalId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const bucket = supabase.storage.from(DOCUMENT_BUCKET);
  const [{ data: folders }, documents] = await Promise.all([bucket.list(animalId, { limit: 1000 }), listDocuments(animalId)]);
  const known = new Set(documents.flatMap((item) => item.sheets.map((sheet) => sheet.id)));
  const abandoned: string[] = [];
  for (const { name } of folders ?? []) {
    if (known.has(name)) continue;
    const { data: files } = await bucket.list(`${animalId}/${name}`);
    if (files?.length && files.every((file) => Date.now() - Date.parse(file.created_at ?? "") > ABANDONED_MS)) {
      abandoned.push(name);
    }
  }
  await removeSheetFiles(animalId, abandoned);
}

/** `full`: no queda espacio. `tooMany`: más de 10 hojas, o ya hay cartilla. */
export type DocumentProblem = "full" | "tooMany" | "futureDate" | "notAllowed" | "failed";

const problemOf = (code: string | undefined): DocumentProblem => {
  switch (code) {
    case "PT413":
      return "full";
    case "PT409":
      return "tooMany";
    case "22008":
      return "futureDate";
    case "42501":
      return "notAllowed";
    default:
      return "failed";
  }
};

export type DocumentFields = Pick<AnimalDocument, "kind" | "title" | "issuedOn" | "provider" | "recordId" | "treatmentId">;

const fieldParams = (fields: DocumentFields) => ({
  p_kind: fields.kind,
  p_title: fields.title ?? undefined,
  p_issued_on: fields.issuedOn ?? undefined,
  p_issued_precision: fields.issuedOn ? ("day" as const) : undefined,
  p_provider: fields.provider ?? undefined,
  p_record_id: fields.recordId ?? undefined,
  p_treatment_id: fields.treatmentId ?? undefined,
});

/** Registra un documento con hojas ya subidas; si es cartilla y ya hay una, se las agrega. */
export async function addDocumentRow(
  animalId: string,
  fields: DocumentFields,
  sheetIds: string[],
): Promise<{ id: string } | { problem: DocumentProblem }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("add_document", {
    p_animal_id: animalId,
    p_files: sheetIds,
    ...fieldParams(fields),
  });
  return error ? { problem: problemOf(error.code) } : { id: data };
}

/**
 * Guarda los datos y las hojas que se agregaron o quitaron. Primero libera
 * lugares, pero nunca deja el documento sin hojas. Repetirla es seguro: lo que
 * ya se hizo no se vuelve a hacer.
 */
export async function updateDocumentRow(
  document: AnimalDocument,
  fields: DocumentFields,
  added: string[],
  removed: string[],
): Promise<DocumentProblem | null> {
  const supabase = await createSupabaseServerClient();
  const update = await supabase.rpc("update_document", {
    p_document_id: document.id,
    ...fieldParams(fields),
    // Lo que este formulario no pregunta se conserva.
    ...(fields.issuedOn && fields.issuedOn === document.issuedOn && document.precision
      ? { p_issued_precision: document.precision }
      : {}),
  });
  if (update.error) return problemOf(update.error.code);

  const current = new Set(document.sheets.map((sheet) => sheet.id));
  const leaving = removed.filter((id) => current.has(id));
  const arriving = added.filter((id) => !current.has(id));
  const last = leaving.length === current.size ? leaving.pop() : undefined;

  const drop = async (id: string) => {
    const { error } = await supabase.rpc("delete_document_file", { p_document_id: document.id, p_file_id: id });
    if (!error) await removeSheetFiles(document.animalId, [id]);
    return error;
  };
  for (const id of leaving) {
    const error = await drop(id);
    if (error) return problemOf(error.code);
  }
  if (arriving.length > 0) {
    const { error } = await supabase.rpc("add_document_files", { p_document_id: document.id, p_files: arriving });
    if (error) return problemOf(error.code);
  }
  const error = last ? await drop(last) : null;
  return error ? problemOf(error.code) : null;
}

/** Elimina el documento y luego sus archivos. El registro relacionado se queda. */
export async function deleteDocumentRow(document: AnimalDocument): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_document", { p_document_id: document.id });
  if (error) return false;
  await removeSheetFiles(document.animalId, document.sheets.map((sheet) => sheet.id));
  return true;
}
