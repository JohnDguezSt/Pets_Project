"use client";

import { type ComponentProps, type ReactNode, type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { blob, type BlobShape, grow, type Point, roundedRect, subtract, toPath } from "./shape";
import styles from "./Carved.module.css";

/** Cuánto tarda en abrirse o cerrarse la muesca de una pieza que aparece o se va. */
const NOTCH_MS = 260;
/** Cuánto tarda la pestaña activa en deslizarse, con la curva del bloque. */
const TAB_MS = 280;
/** Radio de la curva hacia afuera que une la pestaña activa con el bloque. */
const TAB_CURVE = 22;

type CarvedProps = {
  as?: "section" | "nav" | "div";
  /** Recorta con la forma al hijo directo `data-photo` (una foto) en lugar de pintar el bloque de color. */
  mask?: boolean;
  children: ReactNode;
} & Omit<ComponentProps<"section">, "ref">;

/** Variable de CSS en px; admite rem (los tokens) y px. */
function readLength(style: CSSStyleDeclaration, name: string, rem: number): number {
  const value = style.getPropertyValue(name).trim();
  return (Number.parseFloat(value) || 0) * (value.endsWith("rem") ? rem : 1);
}

type Span = readonly [start: number, end: number];

/** La pestaña activa: en un `tablist` o en un grupo de botones. */
const ACTIVE_TAB = ':scope > [data-tabs] :is([aria-selected="true"], [aria-pressed="true"])';

/** Dónde se dibuja ahora la pestaña activa de cada bloque y hacia dónde va. */
const tabs = new WeakMap<HTMLElement, { drawn: Span; target: Element; frame: number }>();

/** Quita la franja de las pestañas, salvo la activa, que queda unida al bloque. */
function cutTabs(outline: Point[], bar: HTMLElement, [start, end]: Span, width: number, soft: number): Point[] {
  const cut = (from: number, to: number) => {
    // Empieza muy por encima del bloque: solo importan las curvas de abajo.
    outline = subtract(
      outline,
      roundedRect({ x: from, y: -200, width: to - from, height: 200 + bar.offsetHeight + soft - 1 }, TAB_CURVE + soft),
    );
  };
  if (start > 6) cut(-200, start + soft);
  if (end < width - 6) cut(end - soft, width + 200);
  return outline;
}

function carve(host: HTMLElement) {
  const width = host.offsetWidth;
  const height = host.offsetHeight;
  const skin = host.querySelector<SVGSVGElement>(":scope > [data-skin]");
  const photo = host.querySelector<HTMLElement>(":scope > [data-photo]");
  if (!width || !height || !(skin || photo)) return;
  const style = getComputedStyle(host);
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const soft = readLength(style, "--carve-soft", rem);
  const gap = readLength(style, "--carve-gap", rem);
  const radius = readLength(style, "--carve-radius", rem);
  const bottom = readLength(style, "--carve-radius-bottom", rem);
  const reach = soft + gap;

  let outline = roundedRect(
    { x: soft, y: soft, width: width - 2 * soft, height: height - 2 * soft },
    radius - soft,
    bottom ? bottom - soft : undefined,
  );
  const bar = host.querySelector<HTMLElement>(":scope > [data-tabs]");
  const drawn = tabs.get(host)?.drawn;
  if (bar && drawn) outline = cutTabs(outline, bar, drawn, width, soft);
  for (const piece of host.querySelectorAll<HTMLElement>(":scope > [data-cut]")) {
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = piece;
    const open = Number(piece.dataset.notch ?? 1);
    if (!w || !h || !open) continue;
    let cut: Point[];
    if (piece.dataset.cut === "blob") {
      const shape = blob(w, h, Number(piece.dataset.shape ?? 0) as BlobShape);
      const path = toPath(shape);
      piece.querySelector("[data-blob-path]")?.setAttribute("d", path);
      const clipped = piece.querySelector<HTMLElement>("[data-blob-clip]");
      if (clipped) clipped.style.clipPath = `path("${path}")`;
      cut = grow(shape, reach).map(([px, py]) => [px + x, py + y]);
      // Pegada a la esquina de arriba: que no quede un resto del bloque entre la pieza y la esquina.
      if (x + w > width - 3 && y < 3) {
        outline = subtract(outline, roundedRect({ x: x + w / 2, y: -200, width: w / 2 + 400, height: 200 + h / 2 }, 2));
      }
    } else {
      const size = (Math.min(w, h) / 2 + reach) * open * 2;
      const straight = Math.max(0, w - h);
      cut = roundedRect(
        { x: x + w / 2 - (straight + size) / 2, y: y + h / 2 - size / 2, width: straight + size, height: size },
        size / 2,
      );
    }
    outline = subtract(outline, cut);
  }
  const path = toPath(outline);
  if (skin) {
    skin.style.setProperty("--carve-stroke", `${2 * soft}px`);
    for (const layer of skin.children) layer.setAttribute("d", path);
  } else if (photo) {
    const image = `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'><path d='${path}' stroke='#000' stroke-width='${2 * soft}' stroke-linejoin='round'/></svg>`;
    photo.style.maskImage = `url("data:image/svg+xml,${encodeURIComponent(image)}")`;
  }
  host.dataset.carved = "";
}

/** Lleva la curva a la pestaña activa: deslizándose si cambió, o de una vez si solo cambió el tamaño. */
function followTab(host: HTMLElement) {
  const target = host.querySelector<HTMLElement>(ACTIVE_TAB);
  if (!target) return;
  const place = (): Span => [target.offsetLeft, target.offsetLeft + target.offsetWidth];
  const state = tabs.get(host);
  if (!state || state.target === target) {
    if (state?.frame) return;
    tabs.set(host, { drawn: place(), target, frame: 0 });
    return;
  }
  cancelAnimationFrame(state.frame);
  const from = state.drawn;
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : TAB_MS;
  let start: number | undefined;
  const step = (now: number) => {
    start ??= now;
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - progress) ** 3;
    // Se mide en cada paso: si la ventana apenas se está abriendo, al principio aún no tiene tamaño.
    const to = place();
    const drawn: Span = [from[0] + (to[0] - from[0]) * eased, from[1] + (to[1] - from[1]) * eased];
    if (!host.isConnected) return;
    tabs.set(host, { drawn, target, frame: progress < 1 ? requestAnimationFrame(step) : 0 });
    carve(host);
  };
  tabs.set(host, { drawn: from, target, frame: requestAnimationFrame(step) });
}

/**
 * Bloque de color con recortes curvos donde encajan otras piezas. Las piezas
 * son hijos DIRECTOS con `data-cut="pill"` (botones y píldoras) o
 * `data-cut="blob"` (ver `CarvedBlob`), colocados con CSS donde van.
 *
 * Quien lo usa define en su clase `--carve-fill`, `--carve-radius`,
 * `--carve-gap` (aire con la pieza), `--carve-soft` (suavidad de las puntas) y,
 * si hacen falta, `--carve-radius-bottom` (arco: otro radio abajo) y
 * `--carve-line` (borde). Un hijo directo `data-tabs` es una barra de pestañas:
 * la que tiene `aria-selected` o
 * `aria-pressed` queda unida al bloque. Hasta que se calcula la forma se ve el mismo
 * bloque sin recortes.
 */
export function Carved({ as, mask = false, className, children, ...rest }: CarvedProps) {
  const ref = useRef<HTMLElement>(null);
  const Tag = (as ?? "section") as "section";

  // En cada render: una pieza pudo aparecer o cambiar de lugar.
  useLayoutEffect(() => {
    const host = ref.current;
    if (!host) return;
    const draw = () => {
      followTab(host);
      carve(host);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(host);
    for (const piece of host.querySelectorAll(`:scope > [data-cut], ${ACTIVE_TAB}`)) observer.observe(piece);
    draw();
    return () => observer.disconnect();
  });

  return (
    <Tag {...rest} ref={ref} data-mask={mask || undefined} className={className ? `${styles.carved} ${className}` : styles.carved}>
      {mask ? null : (
        <svg data-skin className={styles.skin} aria-hidden="true" focusable="false">
          <path className={styles.line} />
          <path className={styles.fill} />
        </svg>
      )}
      {children}
    </Tag>
  );
}

/** Pieza orgánica de color para poner una ilustración; `clip` recorta su contenido con la misma forma. */
export function CarvedBlob({
  shape = 0,
  clip = false,
  className,
  children,
}: {
  shape?: BlobShape;
  clip?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div data-cut="blob" data-shape={shape} className={className ? `${styles.blob} ${className}` : styles.blob} aria-hidden="true">
      <svg className={styles.blobShape} focusable="false">
        <path data-blob-path />
      </svg>
      <div data-blob-clip={clip || undefined} className={styles.blobContent}>
        {children}
      </div>
    </div>
  );
}

/**
 * Abre o cierra con animación la muesca de una pieza (por ejemplo, una flecha
 * que ya no hace falta). La pieza se oculta con `data-closed`.
 */
export function useNotch(piece: RefObject<HTMLElement | null>) {
  const frame = useRef(0);
  return useCallback(
    (open: boolean) => {
      const element = piece.current;
      const host = element?.parentElement;
      if (!element || !host || ("closed" in element.dataset) === !open) return;
      if (open) delete element.dataset.closed;
      else element.dataset.closed = "";
      cancelAnimationFrame(frame.current);
      const from = Number(element.dataset.notch ?? (open ? 0 : 1));
      const to = open ? 1 : 0;
      const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : NOTCH_MS;
      let start: number | undefined;
      frame.current = requestAnimationFrame(function step(now) {
        start ??= now;
        const progress = Math.min(1, (now - start) / duration);
        element.dataset.notch = String(from + (to - from) * (1 - (1 - progress) ** 3));
        if (!element.isConnected) return;
        carve(host);
        if (progress < 1) frame.current = requestAnimationFrame(step);
      });
    },
    [piece],
  );
}
