/**
 * Geometría del encuadre de la foto (recorte cuadrado). Funciones puras, sin
 * navegador, para poder probarlas y razonarlas aparte de la interfaz.
 *
 * Unidades: el marco mide 1 × 1. `x` e `y` son la posición de la esquina
 * superior izquierda de la foto respecto al marco (≤ 0), y `zoom` es 1 cuando
 * el lado corto de la foto llena justo el marco. La foto siempre cubre el
 * marco: nunca quedan bordes vacíos.
 */
export type Crop = { zoom: number; x: number; y: number };
export type Size = { width: number; height: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Tamaño de la foto en unidades del marco. */
export function displayedSize(photo: Size, zoom: number): Size {
  const scale = zoom / Math.min(photo.width, photo.height);
  return { width: photo.width * scale, height: photo.height * scale };
}

/** Ajusta zoom y posición para que la foto cubra el marco. */
export function clampCrop(photo: Size, crop: Crop): Crop {
  const zoom = clamp(crop.zoom, MIN_ZOOM, MAX_ZOOM);
  const { width, height } = displayedSize(photo, zoom);
  return { zoom, x: clamp(crop.x, 1 - width, 0), y: clamp(crop.y, 1 - height, 0) };
}

/** Encuadre inicial: sin zoom y centrado (lo que hacía la app antes del editor). */
export function centeredCrop(photo: Size): Crop {
  const { width, height } = displayedSize(photo, MIN_ZOOM);
  return { zoom: MIN_ZOOM, x: (1 - width) / 2, y: (1 - height) / 2 };
}

/** Desplaza la foto `dx`, `dy` (en unidades del marco). */
export function moveCrop(photo: Size, crop: Crop, dx: number, dy: number): Crop {
  return clampCrop(photo, { ...crop, x: crop.x + dx, y: crop.y + dy });
}

/**
 * Cambia el zoom manteniendo quieto el punto `focus` del marco (el centro,
 * el puntero o el punto medio entre dos dedos).
 */
export function zoomCrop(photo: Size, crop: Crop, zoom: number, focus = { x: 0.5, y: 0.5 }): Crop {
  const next = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  const ratio = next / crop.zoom;
  return clampCrop(photo, {
    zoom: next,
    x: focus.x - (focus.x - crop.x) * ratio,
    y: focus.y - (focus.y - crop.y) * ratio,
  });
}

/** Cuadrado que se recorta, en píxeles de la foto original. */
export function cropRect(photo: Size, crop: Crop): { sx: number; sy: number; size: number } {
  const safe = clampCrop(photo, crop);
  const { width } = displayedSize(photo, safe.zoom);
  const pixelsPerUnit = photo.width / width;
  return { sx: -safe.x * pixelsPerUnit, sy: -safe.y * pixelsPerUnit, size: pixelsPerUnit };
}
