/**
 * Confeti propio en un lienzo (maqueta de cumpleaños): dos cañones desde abajo
 * y una lluvia corta; se detiene solo. Las figuras dependen de la especie.
 * Sin dependencias. Con «reducir movimiento» no hay confeti.
 */
type Shape = "bone" | "heart" | "fish" | "carrot" | "clover" | "feather" | "bubble" | "shell" | "leaf" | "paw";

/** Trazos de Lucide (licencia ISC, ver Icon.tsx), en una cuadrícula de 24 × 24. */
const PATHS: Record<Exclude<Shape, "bubble">, readonly string[]> = {
  bone: ["M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z"],
  heart: ["M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"],
  fish: [
    "M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z",
    "M18 12v.5",
    "M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33",
  ],
  carrot: [
    "M2.27 21.7s9.87-3.5 12.73-6.36a4.5 4.5 0 0 0-6.36-6.37C5.77 11.84 2.27 21.7 2.27 21.7zM8.64 14l-2.05-2.04M15.34 15l-2.46-2.46",
    "M22 9s-1.33-2-3.5-2C16.86 7 15 9 15 9s1.33 2 3.5 2S22 9 22 9z",
    "M15 2s-2 1.33-2 3.5S15 9 15 9s2-1.84 2-3.5C17 3.33 15 2 15 2z",
  ],
  clover: [
    "M16.17 7.83 2 22",
    "M4.02 12a2.827 2.827 0 1 1 3.81-4.17A2.827 2.827 0 1 1 12 4.02a2.827 2.827 0 1 1 4.17 3.81A2.827 2.827 0 1 1 19.98 12a2.827 2.827 0 1 1-3.81 4.17A2.827 2.827 0 1 1 12 19.98a2.827 2.827 0 1 1-4.17-3.81A1 1 0 1 1 4 12",
    "m7.83 7.83 8.34 8.34",
  ],
  feather: [
    "M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z",
    "M16 8 2 22",
    "M17.5 15H9",
  ],
  shell: ["M14 11a2 2 0 1 1-4 0 4 4 0 0 1 8 0 6 6 0 0 1-12 0 8 8 0 0 1 16 0 10 10 0 1 1-20 0 11.93 11.93 0 0 1 2.42-7.22 2 2 0 1 1 3.16 2.44"],
  leaf: ["M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z", "M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"],
  paw: [
    "M13 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
    "M20 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
    "M22 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
    "M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z",
  ],
};

function shapesFor(careGroup: string): readonly [Shape, Shape] {
  switch (careGroup) {
    case "perros":
      return ["bone", "heart"];
    case "gatos":
      return ["fish", "heart"];
    case "pequenos_mamiferos":
      return ["carrot", "clover"];
    case "aves":
      return ["feather", "heart"];
    case "peces":
      return ["bubble", "shell"];
    case "reptiles":
    case "anfibios":
      return ["leaf", "clover"];
    default:
      return ["paw", "heart"];
  }
}

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Segundo en que sale. */
  start: number;
  size: number;
  shape: Shape | "circle" | "strip";
  color: string;
  angle: number;
  spin: number;
  flip: number;
  flipSpeed: number;
};

/** Más de esto y el lienzo cuesta más de lo que se nota. */
const PIXEL_RATIO = 1.5;
/** Tope por si algo queda flotando. */
const MAX_SECONDS = 9;

/** Lanza el confeti en el lienzo y devuelve la función que lo detiene y limpia. */
export function throwConfetti(canvas: HTMLCanvasElement, careGroup: string, light: boolean): () => void {
  const context = canvas.getContext("2d");
  const width = canvas.offsetWidth;
  const height = canvas.offsetHeight;
  if (!context || width === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};

  const css = getComputedStyle(canvas);
  const colors = [1, 2, 3, 4, 5, 6].map((n) => css.getPropertyValue(`--color-confetti-${n}`).trim());
  const outline = css.getPropertyValue("--color-confetti-outline").trim();
  const kinds = shapesFor(careGroup);
  const paths = new Map(kinds.map((kind) => [kind, kind === "bubble" ? [] : PATHS[kind].map((d) => new Path2D(d))]));

  canvas.width = width * PIXEL_RATIO;
  canvas.height = height * PIXEL_RATIO;
  const big = width > 600;
  const count = Math.round((big ? 190 : 95) * (light ? 0.45 : 1));
  const random = Math.random;

  const pieces: Piece[] = Array.from({ length: count }, (_, index) => {
    const rain = index > count * 0.62;
    const right = index % 2 === 1;
    const special = index % 5 < 2;
    return {
      x: rain ? random() * width : right ? width + 10 : -10,
      y: rain ? -30 - random() * height * 0.5 : height * 0.86,
      vx: rain ? (random() - 0.5) * 60 : (right ? -1 : 1) * (0.25 + random() * 0.85) * width * 0.95,
      vy: rain ? 60 + random() * 60 : -(0.75 + random() * 0.75) * height * 1.15,
      start: rain ? 0.5 + random() * 1.6 : random() * 0.28,
      size: special ? (big ? 24 : 17) + random() * (big ? 16 : 9) : (big ? 9 : 6) + random() * (big ? 8 : 5),
      shape: special ? kinds[index % 2 === 0 ? 0 : 1] : random() < 0.3 ? "circle" : "strip",
      color: colors[index % colors.length]!,
      angle: random() * 7,
      spin: (random() - 0.5) * 7,
      flip: random() * 7,
      flipSpeed: 4 + random() * 7,
    };
  });

  const draw = (piece: Piece) => {
    context.save();
    context.translate(piece.x, piece.y);
    context.rotate(piece.angle);
    context.fillStyle = piece.color;
    if (piece.shape === "strip") {
      context.scale(1, Math.cos(piece.flip));
      context.fillRect(-piece.size / 2, -piece.size * 0.9, piece.size, piece.size * 1.8);
    } else if (piece.shape === "circle") {
      context.scale(1, Math.cos(piece.flip));
      context.beginPath();
      context.arc(0, 0, piece.size * 0.6, 0, 7);
      context.fill();
    } else if (piece.shape === "bubble") {
      context.beginPath();
      context.arc(0, 0, piece.size * 0.45, 0, 7);
      context.lineWidth = 2.5;
      context.strokeStyle = piece.color;
      context.stroke();
      context.beginPath();
      context.arc(-piece.size * 0.15, -piece.size * 0.15, piece.size * 0.09, 0, 7);
      context.fill();
    } else {
      const scale = piece.size / 24;
      const shape = paths.get(piece.shape) ?? [];
      context.scale(scale, scale);
      context.translate(-12, -12);
      context.lineJoin = "round";
      context.lineCap = "round";
      context.lineWidth = 1.4;
      context.strokeStyle = outline;
      for (const path of shape) context.fill(path);
      for (const path of shape) context.stroke(path);
    }
    context.restore();
  };

  const clear = () => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  let frame = 0;
  const began = performance.now();
  let last = began;
  const step = (now: number) => {
    const elapsed = (now - began) / 1000;
    const delta = Math.min(0.04, (now - last) / 1000);
    last = now;
    let alive = false;
    clear();
    context.setTransform(PIXEL_RATIO, 0, 0, PIXEL_RATIO, 0, 0);
    for (const piece of pieces) {
      if (elapsed < piece.start) {
        alive = true;
        continue;
      }
      if (piece.y > height + 50 && piece.vy > 0) continue;
      alive = true;
      piece.vy += height * 1.05 * delta;
      const fastest = height * 0.24;
      if (piece.vy > fastest) piece.vy += (fastest - piece.vy) * Math.min(1, 6 * delta);
      piece.vx *= 1 - 1.5 * delta;
      piece.x += (piece.vx + Math.sin(piece.flip) * 22) * delta;
      piece.y += piece.vy * delta;
      piece.angle += piece.spin * delta;
      piece.flip += piece.flipSpeed * delta;
      draw(piece);
    }
    if (alive && elapsed < MAX_SECONDS) frame = requestAnimationFrame(step);
    else clear();
  };
  frame = requestAnimationFrame(step);

  return () => {
    cancelAnimationFrame(frame);
    clear();
  };
}
