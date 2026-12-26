"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import {
  DOCUMENT_KINDS,
  looksLikePdf,
  MAX_PDF_BYTES,
  MAX_SHEETS,
  PROVIDER_MAX,
  TITLE_MAX,
} from "@/domain/documents/documents";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import {
  addDocumentRow,
  deleteDocumentRow,
  type DocumentFields,
  type DocumentProblem,
  getDocumentUsage,
  listDocuments,
  removeAbandonedSheets,
  removeSheetFiles,
  updateDocumentRow,
  uploadSheet,
} from "@/server/documents";
import { processSheet } from "@/server/photo-processing";
import { rememberVeterinarian } from "@/server/veterinarians";

const t = getMessages().documents;

export type DocumentInput = { kind: string; title: string; issuedOn: string; provider: string; link: string };
export type DocumentField = "title" | "issuedOn" | "provider";
type Failure = {
  ok: false;
  message: string;
  fieldErrors?: Partial<Record<DocumentField, string>>;
  /** Las hojas recién subidas se borraron: hay que volver a enviarlas. */
  uploadsGone?: boolean;
};
export type DocumentResult = { ok: true; id: string } | Failure;

const fail = (message: string, rest: Omit<Failure, "ok" | "message"> = {}): Failure => ({ ok: false, message, ...rest });

const problemText: Record<DocumentProblem, string> = {
  full: t.errors.full,
  tooMany: t.errors.tooMany(MAX_SHEETS),
  futureDate: t.errors.futureDate,
  notAllowed: t.errors.notAllowed,
  failed: t.errors.unexpected,
};

/** Animal del que la persona es tutora, o null. Solo así se ven y guardan documentos. */
async function editableAnimal(animalId: string) {
  if (!(await getCurrentUser())) return null;
  const animal = await getMyAnimal(animalId);
  return animal?.canKeep ? animal : null;
}

const oneLine = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().max(max, t.errors.tooLong(max)).regex(/^\P{Cc}*$/u, t.errors.invalidText))
    .transform((value) => value || null);

const input = z.object({
  kind: z.enum(DOCUMENT_KINDS),
  title: oneLine(TITLE_MAX),
  provider: oneLine(PROVIDER_MAX),
  issuedOn: z
    .string()
    .refine((value) => value === "" || (parseCivilDate(value) !== null && value >= "1900-01-01"), t.errors.invalidDate)
    .transform((value) => value || null),
  /** «registro:<id>», «tratamiento:<id>» o vacío. La base revisa que sea de este animal. */
  link: z.union([z.literal(""), z.templateLiteral([z.enum(["registro", "tratamiento"]), ":", z.uuid()])]),
});
const ids = z.array(z.uuid()).max(MAX_SHEETS);

async function readFields(raw: DocumentInput): Promise<DocumentFields | Failure> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Failure["fieldErrors"] = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path[0] as DocumentField] ??= issue.message;
    return fail(t.errors.review, { fieldErrors });
  }
  const user = await getCurrentUser();
  if (user && parsed.data.issuedOn && parsed.data.issuedOn > toIsoDate(todayIn(await getMyTimeZone(user.id)))) {
    return fail(t.errors.review, { fieldErrors: { issuedOn: t.errors.futureDate } });
  }
  const { link, ...fields } = parsed.data;
  const [target, id = null] = link.split(":");
  return {
    ...fields,
    recordId: target === "registro" ? id : null,
    treatmentId: target === "tratamiento" ? id : null,
  };
}

const problem = (kind: DocumentProblem, rest?: Omit<Failure, "ok" | "message">) =>
  kind === "futureDate"
    ? fail(t.errors.review, { fieldErrors: { issuedOn: t.errors.futureDate }, ...rest })
    : fail(problemText[kind], rest);

/**
 * Sube una hoja. Cada una va en su propia petición por el límite de Vercel; el
 * documento se guarda después, con todas. Las fotos se vuelven a codificar
 * aquí sin metadatos; los PDF ya llegan limpios del navegador (clean-pdf.ts).
 */
export async function uploadDocumentSheet(animalId: string, formData: FormData): Promise<DocumentResult> {
  const animal = await editableAnimal(animalId);
  if (!animal) return fail(t.errors.notAllowed);
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fail(t.errors.unexpected);

  const bytes = Buffer.from(await file.arrayBuffer());
  let files: Parameters<typeof uploadSheet>[1];
  if (looksLikePdf(bytes)) {
    if (bytes.length > MAX_PDF_BYTES) return fail(t.errors.pdfTooLarge);
    files = { "archivo.pdf": bytes };
  } else {
    const processed = await processSheet(bytes);
    if (typeof processed === "string") return fail(processed === "tooLarge" ? t.errors.photoTooLarge : t.errors.format);
    files = processed;
  }
  const id = await uploadSheet(animal.id, files);
  if (id) return { ok: true, id };
  const usage = await getDocumentUsage();
  return fail(usage.used >= usage.limit ? t.errors.full : t.errors.unexpected);
}

/** Guarda un documento con las hojas ya subidas. */
export async function saveDocument(animalId: string, raw: DocumentInput, sheetIds: string[]): Promise<DocumentResult> {
  const animal = await editableAnimal(animalId);
  const sheets = ids.min(1).safeParse(sheetIds);
  if (!animal) return fail(t.errors.notAllowed);
  if (!sheets.success) return fail(t.errors.noSheets);
  const fields = await readFields(raw);
  if ("ok" in fields) return fields;

  const result = await addDocumentRow(animal.id, fields, sheets.data);
  if ("problem" in result) {
    // Sin espacio: lo recién subido no debe seguir ocupándolo.
    const uploadsGone = result.problem === "full";
    if (uploadsGone) await removeSheetFiles(animal.id, sheets.data);
    return problem(result.problem, { uploadsGone });
  }
  after(() => removeAbandonedSheets(animal.id));
  await rememberVeterinarian(fields.provider);
  revalidatePath("/mis-mascotas", "layout");
  return { ok: true, id: result.id };
}

/** «Editar datos»: los campos y las hojas que se agregaron o quitaron. */
export async function updateDocument(
  animalId: string,
  documentId: string,
  raw: DocumentInput,
  added: string[],
  removed: string[],
): Promise<DocumentResult> {
  const animal = await editableAnimal(animalId);
  const sheets = z.object({ added: ids, removed: ids }).safeParse({ added, removed });
  const document = animal && (await listDocuments(animal.id)).find((item) => item.id === documentId);
  if (!animal || !document || !sheets.success) return fail(t.errors.notAllowed);
  const fields = await readFields(raw);
  if ("ok" in fields) return fields;

  const result = await updateDocumentRow(document, fields, sheets.data.added, sheets.data.removed);
  if (!result) await rememberVeterinarian(fields.provider);
  revalidatePath("/mis-mascotas", "layout");
  if (result) {
    const uploadsGone = result === "full";
    if (uploadsGone) await removeSheetFiles(animal.id, sheets.data.added);
    return problem(result, { uploadsGone });
  }
  after(() => removeAbandonedSheets(animal.id));
  return { ok: true, id: document.id };
}

/** «Eliminar»: lo borra de verdad, con sus archivos. */
export async function deleteDocument(animalId: string, documentId: string): Promise<boolean> {
  const animal = await editableAnimal(animalId);
  const document = animal && (await listDocuments(animal.id)).find((item) => item.id === documentId);
  if (!document || !(await deleteDocumentRow(document))) return false;
  revalidatePath("/mis-mascotas", "layout");
  return true;
}
