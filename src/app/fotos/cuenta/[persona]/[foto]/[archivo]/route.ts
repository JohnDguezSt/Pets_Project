import { z } from "zod";
import { PARTY_PHOTO_BUCKET, type PartyPhotoSize } from "@/server/account";
import { downloadPhoto, photoResponse } from "@/server/photos";

const uuid = z.uuid();
const SIZES = new Set<string>(["grande", "miniatura"] satisfies PartyPhotoSize[]);

/**
 * Foto de la persona: /fotos/cuenta/<persona>/<foto>/<tamaño>.webp. Igual que
 * las de las mascotas (ver src/app/fotos/[animal]): dirección fija por foto y
 * las políticas del bucket deciden quién la ve (solo su dueña).
 */
export async function GET(_request: Request, ctx: RouteContext<"/fotos/cuenta/[persona]/[foto]/[archivo]">) {
  const { persona, foto, archivo } = await ctx.params;
  const size = archivo.replace(/\.webp$/, "");
  if (!uuid.safeParse(persona).success || !uuid.safeParse(foto).success || !archivo.endsWith(".webp") || !SIZES.has(size)) {
    return photoResponse(null);
  }
  return photoResponse(await downloadPhoto(`${persona}/${foto}`, size as PartyPhotoSize, PARTY_PHOTO_BUCKET));
}
