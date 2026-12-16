/**
 * Banners de publicidad (decisión del responsable, 2026-12-16): solo imágenes
 * que entrega el negocio, ya con su texto y su botón; nada con formato de
 * noticia ni tarjeta compuesta, y sin opción de pago para quitarlos.
 *
 * Reglas:
 * - Lugares: arriba de Inicio, al final del perfil, «Mis mascotas» sin
 *   mascotas y columna derecha de Inicio en escritorio. Nunca en formularios
 *   (entrar, registrar, editar, foto) ni en «¡Listo!».
 * - Cada campaña entrega dos imágenes fijas (sin animación): 12:5, mínimo
 *   1200 × 500 px, y 3:2, mínimo 1200 × 800 px. No se recortan.
 * - Segmentación solo por fechas (y, cuando exista, ciudad o zona); nunca por
 *   las mascotas de la persona ni por su salud.
 * - Si no hay campaña activa para un lugar, se ve el anuncio propio
 *   «Anúnciate aquí» (también es publicidad y lleva su etiqueta), para tener
 *   siempre en cuenta cuánto ocupa cada banner (pedido del responsable).
 *
 * [PENDIENTE] De dónde salen las campañas (tabla, panel de administración) y
 * pasar de Vercel Hobby a un plan comercial antes de publicar la primera.
 * Mientras tanto la lista está vacía y solo se ve «Anúnciate aquí».
 */

export type AdSlot = "homeTop" | "homeSide1" | "homeSide2" | "petProfile" | "petsEmpty";

export type AdCampaign = {
  id: string;
  /** Texto alternativo con la oferta, p. ej. «Veterinaria Sol: 20 % en vacunas». */
  alt: string;
  /** Página del negocio; se abre en otra pestaña, marcada como patrocinada. */
  href: string;
  /** Imagen 12:5 (móvil y columna). */
  wide: string;
  /** Imagen 3:2 (arriba de Inicio en escritorio). */
  large: string;
  slots: readonly AdSlot[];
  /** Fechas civiles AAAA-MM-DD, ambas incluidas. */
  starts: string;
  ends: string;
};

const campaigns: readonly AdCampaign[] = [];

/** Mostrar «Anúnciate aquí» cuando un lugar no tiene campaña. */
export const SHOW_HOUSE_AD = true;

/**
 * [PENDIENTE] Correo para los negocios que quieren anunciarse. Es un ejemplo
 * (dominio reservado) hasta que exista el correo real.
 */
export const ADS_CONTACT_EMAIL = "anuncios@example.com";

/** Color del anuncio propio en cada lugar: se alternan para no repetir. */
export const houseTone: Record<AdSlot, "amber" | "teal"> = {
  homeTop: "amber",
  homeSide1: "teal",
  homeSide2: "amber",
  petProfile: "teal",
  petsEmpty: "amber",
};

/** La campaña activa para un lugar en la fecha dada (AAAA-MM-DD), o null. */
export function bannerFor(
  slot: AdSlot,
  today: string,
  list: readonly AdCampaign[] = campaigns,
): AdCampaign | null {
  return list.find((c) => c.slots.includes(slot) && c.starts <= today && today <= c.ends) ?? null;
}

/** Si el lugar ocupa espacio en la página: con campaña o con «Anúnciate aquí». */
export function slotShown(slot: AdSlot, today: string): boolean {
  return SHOW_HOUSE_AD || bannerFor(slot, today) !== null;
}
