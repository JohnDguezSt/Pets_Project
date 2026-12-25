"use client";

import { type ComponentProps, type ReactNode, type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { blob, type BlobShape, grow, type Point, roundedRect, subtract, toPath } from "./shape";
import styles from "./Carved.module.css";

/** Cuánto tarda en abrirse o cerrarse la muesca de una pieza que aparece o se va. */
const NOTCH_MS = 260;

type CarvedProps = {
  as?: "section" | "nav" | "div";
  children: ReactNode;
} & Omit<ComponentProps<"section">, "ref">;

/** Variable de CSS en px; admite rem (los tokens) y px. */
function readLength(style: CSSStyleDeclaration, name: string, rem: number): number {
  const value = style.getPropertyValue(name).trim();
  return (Number.parseFloat(value) || 0) * (value.endsWith("rem") ? rem : 1);
}

function carve(host: HTMLElement) {
  const width = host.offsetWidth;
  const height = host.offsetHeight;
  const skin = host.querySelector<SVGSVGElement>(":scope > [data-skin]");
  if (!width || !height || !skin) return;
  const style = getComputedStyle(host);
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const soft = readLength(style, "--carve-soft", rem);
  const gap = readLength(style, "--carve-gap", rem);
  const radius = readLength(style, "--carve-radius", rem);
  const reach = soft + gap;

  let outline = roundedRect({ x: soft, y: soft, width: width - 2 * soft, height: height - 2 * soft }, radius - soft);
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
  skin.style.setProperty("--carve-stroke", `${2 * soft}px`);
  const path = toPath(outline);
  for (const layer of skin.children) layer.setAttribute("d", path);
  host.dataset.carved = "";
}

/**
 * Bloque de color con recortes curvos donde encajan otras piezas. Las piezas
 * son hijos DIRECTOS con `data-cut="pill"` (botones y píldoras) o
 * `data-cut="blob"` (ver `CarvedBlob`), colocados con CSS donde van.
 *
 * Quien lo usa define en su clase `--carve-fill`, `--carve-radius`,
 * `--carve-gap` (aire con la pieza), `--carve-soft` (suavidad de las puntas) y,
 * si lleva borde, `--carve-line`. Hasta que se calcula la forma se ve el mismo
 * bloque sin recortes.
 */
export function Carved({ as, className, children, ...rest }: CarvedProps) {
  const ref = useRef<HTMLElement>(null);
  const Tag = (as ?? "section") as "section";

  // En cada render: una pieza pudo aparecer o cambiar de lugar.
  useLayoutEffect(() => {
    const host = ref.current;
    if (!host) return;
    const observer = new ResizeObserver(() => carve(host));
    observer.observe(host);
    for (const piece of host.querySelectorAll(":scope > [data-cut]")) observer.observe(piece);
    carve(host);
    return () => observer.disconnect();
  });

  return (
    <Tag {...rest} ref={ref} className={className ? `${styles.carved} ${className}` : styles.carved}>
      <svg data-skin className={styles.skin} aria-hidden="true" focusable="false">
        <path className={styles.line} />
        <path className={styles.fill} />
      </svg>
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
