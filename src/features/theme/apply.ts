import { COLOR_THEMES, type ColorTheme } from "@/domain/account/color-themes";

const KEY = "colores";

/**
 * Va al principio de la página: aplica la combinación que se usó por última vez
 * en este dispositivo antes de pintar, para que no parpadee otro color
 * mientras llega la de la cuenta.
 */
export const colorsScript = `try{var c=localStorage.getItem("${KEY}");if(${JSON.stringify(COLOR_THEMES)}.includes(c))document.documentElement.dataset.colors=c}catch(e){}`;

/**
 * Lo elegido en esta visita, por persona. Next conserva las pantallas ocultas
 * con la combinación que tenían: al volver a ellas manda lo último elegido.
 */
let chosen: { person: string; theme: ColorTheme } | null = null;

export function applyColors(person: string, theme: ColorTheme, choose = false) {
  if (choose) chosen = { person, theme };
  const current = chosen?.person === person ? chosen.theme : theme;
  document.documentElement.dataset.colors = current;
  try {
    localStorage.setItem(KEY, current);
  } catch {
    // Sin almacenamiento: se aplica al llegar la de la cuenta.
  }
}
