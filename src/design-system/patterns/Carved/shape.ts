/**
 * Geometría de los bloques recortados (maqueta aprobada el 25 dic 2026): un
 * rectángulo redondeado al que se le quitan las piezas que encajan en él.
 *
 * Se recorta una versión encogida del bloque y el trazo redondo del SVG le
 * devuelve el grosor: así TODAS las puntas quedan suaves y la separación con la
 * pieza es pareja. Las curvas tienen medida fija; al ensanchar el bloque solo
 * crecen los tramos rectos. Todo en píxeles y sin tocar el DOM.
 */
export type Point = readonly [x: number, y: number];
export type Box = { x: number; y: number; width: number; height: number };

/**
 * Contorno de un rectángulo redondeado, con un punto por píxel más o menos.
 * Con `bottom`, las esquinas de abajo llevan su propio radio (fotos en arco).
 */
export function roundedRect({ x, y, width, height }: Box, radius: number, bottom?: number): Point[] {
  const top = Math.max(0, Math.min(radius, width / 2, bottom === undefined ? height / 2 : height));
  const low = bottom === undefined ? top : Math.max(0, Math.min(bottom, width / 2, height - top));
  const points: Point[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
    for (let i = 0; i < n; i++) points.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  };
  const arc = (cx: number, cy: number, r: number, from: number) => {
    const n = Math.ceil(r * 1.6);
    for (let i = 0; i < n; i++) {
      const angle = from + ((Math.PI / 2) * i) / n;
      points.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
    }
  };
  line(x + top, y, x + width - top, y);
  arc(x + width - top, y + top, top, -Math.PI / 2);
  line(x + width, y + top, x + width, y + height - low);
  arc(x + width - low, y + height - low, low, 0);
  line(x + width - low, y + height, x + low, y + height);
  arc(x + low, y + height - low, low, Math.PI / 2);
  line(x, y + height - low, x, y + top);
  arc(x + top, y + top, top, Math.PI);
  return points;
}

/** Formas orgánicas: exponente y dos ondas (amplitud y fase) por forma. */
const BLOBS = [
  [2.5, 0.075, 0.5, 0.05, 2.4],
  [2.4, 0.06, 2.6, 0.055, 0.6],
] as const;
export type BlobShape = 0 | 1;

/** Contorno orgánico que llena exactamente `width` × `height`. */
export function blob(width: number, height: number, shape: BlobShape, steps = 260): Point[] {
  const [power, a2, f2, a3, f3] = BLOBS[shape];
  const raw = Array.from({ length: steps }, (_, i): Point => {
    const angle = (i / steps) * 2 * Math.PI;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const r =
      (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power) *
      (1 + a2 * Math.sin(2 * angle + f2) + a3 * Math.sin(3 * angle + f3));
    return [r * c, r * s];
  });
  const xs = raw.map((point) => point[0]);
  const ys = raw.map((point) => point[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return raw.map(([x, y]) => [((x - x0) / (x1 - x0)) * width, ((y - y0) / (y1 - y0)) * height]);
}

/** Agranda un contorno `distance` píxeles hacia afuera. */
export function grow(points: readonly Point[], distance: number): Point[] {
  return points.map((point, i) => {
    const before = points[(i + points.length - 1) % points.length]!;
    const after = points[(i + 1) % points.length]!;
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    return [point[0] + (dy / length) * distance, point[1] - (dx / length) * distance];
  });
}

function inside(outline: readonly Point[], [x, y]: Point): boolean {
  let result = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]!;
    const b = outline[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) result = !result;
  }
  return result;
}

/** Quita `cut` de `outline`: donde se cruzan, el borde sigue el de la pieza. */
export function subtract(outline: readonly Point[], cut: readonly Point[]): Point[] {
  const covered = outline.map((point) => inside(cut, point));
  const n = outline.length;
  const start = covered.findIndex((value, i) => !value && covered[(i + 1) % n]);
  if (start < 0) return [...outline];
  const within = cut.map((point) => inside(outline, point));
  const result: Point[] = [];
  for (let i = 1; i <= n; i++) {
    const k = (start + i) % n;
    if (!covered[k]) {
      result.push(outline[k]!);
      continue;
    }
    if (covered[(k + n - 1) % n]) continue;
    const first = within.findIndex((value, q) => value && !within[(q + cut.length - 1) % cut.length]);
    if (first < 0) continue;
    const edge: Point[] = [];
    for (let q = 0; q < cut.length && within[(first + q) % cut.length]; q++) edge.push(cut[(first + q) % cut.length]!);
    const from = outline[(k + n - 1) % n]!;
    const distance = (point: Point) => Math.hypot(point[0] - from[0], point[1] - from[1]);
    if (distance(edge[0]!) > distance(edge.at(-1)!)) edge.reverse();
    result.push(...edge);
  }
  return result;
}

export const toPath = (points: readonly Point[]) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;

/** La misma forma orgánica como `clip-path` en porcentajes: recorta una foto de cualquier tamaño sin medirla. */
export const blobClip = (shape: BlobShape) =>
  `polygon(${blob(100, 100, shape, 72)
    .map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`)
    .join(",")})`;
