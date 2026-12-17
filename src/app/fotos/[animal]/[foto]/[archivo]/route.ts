import { z } from "zod";
import type { PhotoSize } from "@/server/photo-processing";
import { downloadPhoto } from "@/server/photos";

const uuid = z.uuid();
const SIZES = new Set<string>(["grande", "miniatura", "original"] satisfies PhotoSize[]);

/**
 * Foto de una mascota con una dirección fija: /fotos/<animal>/<foto>/<tamaño>.webp.
 *
 * Cada foto nueva tiene otro identificador y nunca se sobrescribe, así que el
 * navegador puede guardarla y no volver a descargarla en cada pantalla (los
 * enlaces firmados cambiaban en cada visita). La descarga usa la sesión de la
 * persona: las políticas del bucket deciden si puede verla; si no, 404.
 */
export async function GET(_request: Request, ctx: RouteContext<"/fotos/[animal]/[foto]/[archivo]">) {
  const { animal, foto, archivo } = await ctx.params;
  const size = archivo.replace(/\.webp$/, "");
  if (!uuid.safeParse(animal).success || !uuid.safeParse(foto).success || !archivo.endsWith(".webp") || !SIZES.has(size)) {
    return notFound();
  }
  const bytes = await downloadPhoto(`${animal}/${foto}`, size as PhotoSize);
  if (!bytes) return notFound();
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/webp",
      // Solo en el navegador de la persona (nunca en un caché compartido).
      "Cache-Control": "private, max-age=2592000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function notFound() {
  return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}
