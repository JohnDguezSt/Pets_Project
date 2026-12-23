import { z } from "zod";
import type { PhotoSize } from "@/server/photo-processing";
import { downloadPhoto, photoResponse } from "@/server/photos";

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
    return photoResponse(null);
  }
  return photoResponse(await downloadPhoto(`${animal}/${foto}`, size as PhotoSize));
}
