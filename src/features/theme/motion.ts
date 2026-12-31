const KEY = "animaciones";

export const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * `data-motion="off"` en <html> deja todo quieto (tokens/semantic.css). Manda lo
 * elegido en Cuenta, que se recuerda en el dispositivo; si no, lo que pida el sistema.
 * Va completa en el script inicial: no puede usar nada de fuera.
 */
function settle(key: string, reduced: string) {
  let choice: string | null = null;
  try {
    choice = localStorage.getItem(key);
  } catch {
    // Sin almacenamiento: manda el dispositivo.
  }
  const root = document.documentElement;
  if (choice ? choice === "no" : matchMedia(reduced).matches) root.dataset.motion = "off";
  else delete root.dataset.motion;
}

/** Antes de pintar, para que nada alcance a moverse; y si el sistema cambia con la app abierta. */
export const motionScript = `(function(){var f=${settle.toString()};var go=function(){f("${KEY}","${REDUCED}")};go();matchMedia("${REDUCED}").addEventListener("change",go)})();`;

/** Lo elegido en esta visita, por persona: manda sobre las pantallas que Next conserva ocultas. */
let chosen: { person: string; animations: boolean | null } | null = null;

export function applyMotion(person: string, animations: boolean | null, choose = false) {
  if (choose) chosen = { person, animations };
  const current = chosen?.person === person ? chosen.animations : animations;
  try {
    if (current === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, current ? "si" : "no");
  } catch {
    // Sin almacenamiento no se recuerda; se aplica con lo de abajo.
  }
  settle(KEY, REDUCED);
  if (current !== null) {
    if (current) delete document.documentElement.dataset.motion;
    else document.documentElement.dataset.motion = "off";
  }
}
