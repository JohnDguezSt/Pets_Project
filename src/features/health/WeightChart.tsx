"use client";

import { type PointerEvent, useLayoutEffect, useRef, useState } from "react";
import { getMessages } from "@/i18n";
import styles from "./WeightChart.module.css";

export type WeightPoint = {
  /** AAAA-MM-DD. */
  date: string;
  value: number;
  /** «31.4 kg» y «12 dic 2026», para el detalle. */
  label: string;
  day: string;
  /** «dic», en el eje. */
  month: string;
};

const HEIGHT = 230;
const TOP = 46;
const BOTTOM = 42;
const RIGHT = 22;
const LEFT = 48;
/** Separación mínima entre dos textos del eje. */
const LABEL_GAP = 42;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * El peso a lo largo del tiempo, con fechas reales en el eje y sin rangos
 * ideales ni mensajes. Al pasar sobre un punto dice su valor y su día; los
 * mismos datos están en la tabla.
 */
export function WeightChart({ points, label }: { points: readonly WeightPoint[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () => setWidth(Math.max(box.clientWidth, 200));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const times = points.map((point) => Date.parse(point.date));
  const values = points.map((point) => point.value);
  const [from, to] = [Math.min(...times), Math.max(...times)];
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const x = (index: number) => LEFT + ((times[index]! - from) / Math.max(to - from, 1)) * (width - LEFT - RIGHT);
  const y = (value: number) => (high === low ? (TOP + HEIGHT - BOTTOM) / 2 : HEIGHT - BOTTOM - ((value - low) / (high - low)) * (HEIGHT - TOP - BOTTOM));
  const ticks = high === low ? [low] : [low, (low + high) / 2, high];
  const digits = high >= 1000 ? 0 : high - low < 0.4 ? 2 : 1;
  const last = points.length - 1;

  // El primero y el último siempre llevan su mes; los demás, si caben.
  const axis: number[] = [];
  points.forEach((_, index) => {
    const fits = index === 0 || (x(index) - x(axis.at(-1)!) >= LABEL_GAP && x(last) - x(index) >= LABEL_GAP);
    if (fits || (index === last && x(last) - x(axis.at(-1)!) >= LABEL_GAP)) axis.push(index);
  });

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = event.clientX - box.left;
    setAt(points.reduce((best, _, index) => (Math.abs(x(index) - position) < Math.abs(x(best) - position) ? index : best), 0));
  };
  const shown = at === null ? undefined : points[at];

  return (
    <div ref={ref} className={styles.chart} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} height={HEIGHT} aria-hidden="true" onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {ticks.map((tick) => (
          <g key={tick}>
            <path className={styles.guide} d={`M${LEFT} ${y(tick)}H${width - RIGHT + 14}`} />
            <text x={LEFT - 10} y={y(tick) + 5} textAnchor="end">
              {Number(tick.toFixed(digits))}
            </text>
          </g>
        ))}
        {at === null ? null : <path className={styles.cross} d={`M${x(at)} ${TOP - 8}V${HEIGHT - BOTTOM}`} />}
        <polyline className={styles.line} points={points.map((point, index) => `${x(index)},${y(point.value)}`).join(" ")} />
        {points.map((point, index) => (
          <circle key={`${point.date}-${index}`} cx={x(index)} cy={y(point.value)} r="5.5" />
        ))}
        {axis.map((index) => (
          <text key={index} x={x(index)} y={HEIGHT - 8} textAnchor={index === 0 ? "start" : index === last ? "end" : "middle"}>
            {points[index]!.month}
          </text>
        ))}
        <text className={styles.last} x={x(last) + 8} y={y(points[last]!.value) - 15} textAnchor="end">
          {points[last]!.label}
        </text>
      </svg>
      <p
        className={styles.tip}
        data-on={shown ? "" : undefined}
        style={shown && at !== null ? { insetInlineStart: clamp(x(at), 64, width - 64), insetBlockStart: y(shown.value) - 12 } : undefined}
        aria-hidden="true"
      >
        <b>{shown?.label}</b>
        {shown?.day}
      </p>
    </div>
  );
}

/** Sin suficientes pesos para una gráfica. */
export function FewWeights() {
  const t = getMessages().health.weightPage;
  return (
    <p className={styles.few}>
      <b>{t.fewTitle}</b>
      {t.fewText}
    </p>
  );
}
