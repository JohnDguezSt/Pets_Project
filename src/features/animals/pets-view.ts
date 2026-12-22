/** Cómo ver Mis mascotas. Se recuerda en este dispositivo con una cookie, para que el servidor ya mande la vista elegida. */
export type PetsView = "mosaic" | "list";

export const PETS_VIEW_COOKIE = "vista_mascotas";

export function parsePetsView(value: string | undefined): PetsView {
  return value === "list" ? "list" : "mosaic";
}

/** Guarda la elección (en el navegador). No es un dato sensible. */
export function rememberPetsView(view: PetsView) {
  const oneYear = 60 * 60 * 24 * 365;
  document.cookie = `${PETS_VIEW_COOKIE}=${view}; path=/mis-mascotas; max-age=${oneYear}; samesite=lax`;
}
