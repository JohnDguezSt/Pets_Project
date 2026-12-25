/** Combinaciones de colores que se pueden elegir; sus tonos están en design-system/tokens/themes.css. */
export const COLOR_THEMES = ["laguna", "uva", "mar", "bosque", "cereza", "arena", "rosa", "menta"] as const;

export type ColorTheme = (typeof COLOR_THEMES)[number];

export const DEFAULT_COLOR_THEME: ColorTheme = "laguna";

export function parseColorTheme(value: unknown): ColorTheme {
  return COLOR_THEMES.find((theme) => theme === value) ?? DEFAULT_COLOR_THEME;
}
