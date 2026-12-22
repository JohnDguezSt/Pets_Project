import { z } from "zod";
import { downloadSheet, SHEET_FILES, type SheetFile } from "@/server/documents";

const uuid = z.uuid();

/**
 * Archivo de un documento: /documentos/<animal>/<hoja>/<archivo>. Se descarga
 * con la sesión de la persona y las políticas del bucket deciden si puede
 * verlo; si no, 404. No hay enlaces públicos ni firmados.
 */
export async function GET(_request: Request, ctx: RouteContext<"/documentos/[animal]/[hoja]/[archivo]">) {
  const { animal, hoja, archivo } = await ctx.params;
  const file = SHEET_FILES.find((name) => name === archivo) satisfies SheetFile | undefined;
  const bytes =
    file && uuid.safeParse(animal).success && uuid.safeParse(hoja).success ? await downloadSheet(animal, hoja, file) : null;
  if (!file || !bytes) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(bytes, {
    headers: {
      "Content-Type": file.endsWith(".pdf") ? "application/pdf" : "image/webp",
      "Content-Disposition": "inline",
      // Es información médica: el navegador la suelta pronto, por si el equipo es compartido.
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
