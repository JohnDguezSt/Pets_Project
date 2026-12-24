import { getMessages, locale } from "@/i18n";
import type { HealthRecord, WeightDetails } from "@/server/health";
import { formatAxisMonth, formatDayInMonth, formatRecordDate, gramsTo } from "./format";
import styles from "./WeightChart.module.css";

type Frame = {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
};
const COMPACT: Frame = { width: 320, height: 190, left: 44, right: 312, top: 20, bottom: 160 };
/** Escritorio: más ancha, con el valor sobre cada punto y su día en el eje. */
const LARGE: Frame = { width: 600, height: 245, left: 62, right: 574, top: 32, bottom: 208 };
/** Separación mínima entre dos textos de la gráfica grande. */
const LABEL_GAP = 52;

const steps = [
  0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000,
];

/** Escala «redonda» con unas 3 líneas guía. */
function scale(min: number, max: number) {
  const span = Math.max(max - min, Math.abs(max) * 0.02, 0.1);
  const step =
    steps.find((candidate) => span / candidate <= 3) ?? steps.at(-1)!;
  const low = Math.floor(min / step) * step;
  let high = Math.ceil(max / step) * step;
  if (high === low) high = low + step;
  const ticks: number[] = [];
  for (let value = low; value <= high + step / 2; value += step)
    ticks.push(Number(value.toFixed(3)));
  return { low, high, ticks };
}

/**
 * Gráfica de peso (decisión D3, maqueta sección 14): solo con 3 pesos o más,
 * fechas reales en el eje y sin rangos ideales, flechas ni mensajes. La
 * misma información está en la tabla de abajo.
 */
export function WeightChart({
  name,
  weights,
  unit,
  large = false,
}: {
  name: string;
  weights: readonly HealthRecord[];
  unit: WeightDetails["unit"];
  large?: boolean;
}) {
  const frame = large ? LARGE : COMPACT;
  const t = getMessages().health;
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit === "g" ? 0 : 1,
  });
  const points = [...weights]
    .filter((record) => record.weight)
    .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn))
    .map((record) => ({
      date: record.occurredOn,
      time: Date.parse(`${record.occurredOn}T00:00:00Z`),
      value: gramsTo(record.weight!.grams, unit),
    }));
  if (points.length < 3) return null;

  const first = points[0]!;
  const last = points.at(-1)!;
  const { low, high, ticks } = scale(
    Math.min(...points.map((p) => p.value)),
    Math.max(...points.map((p) => p.value)),
  );
  const span = Math.max(last.time - first.time, 1);
  const x = (time: number) =>
    frame.left + ((time - first.time) / span) * (frame.right - frame.left);
  const y = (value: number) =>
    frame.bottom - ((value - low) / (high - low)) * (frame.bottom - frame.top);
  const label = (value: number) => `${number.format(value)} ${t.units[unit]}`;

  const axis: { x: number; text: string }[] = [];
  /** Puntos con su valor y su día escritos (gráfica grande). */
  const labelled = new Set<number>();
  if (large) {
    // Del último al primero: el más reciente siempre lleva su texto.
    let previous = Infinity;
    for (let i = points.length - 1; i >= 0; i--) {
      const at = x(points[i]!.time);
      if (previous - at < LABEL_GAP) continue;
      previous = at;
      labelled.add(i);
      axis.unshift({ x: at, text: formatDayInMonth(points[i]!.date, "day") });
    }
  } else {
    // Hasta 4 meses en el eje, repartidos entre los puntos, sin repetir.
    const picks = Math.min(4, points.length);
    for (let i = 0; i < picks; i++) {
      const point = points[Math.round((i * (points.length - 1)) / (picks - 1))]!;
      const text = formatAxisMonth(point.date);
      if (!axis.some((item) => item.text === text))
        axis.push({ x: x(point.time), text });
    }
  }

  return (
    <figure className={styles.box} data-large={large || undefined}>
      <svg
        viewBox={`0 0 ${frame.width} ${frame.height}`}
        className={styles.chart}
        role="img"
        aria-label={t.weightPage.chartLabel(
          name,
          formatRecordDate(first.date, "day"),
          formatRecordDate(last.date, "day"),
          label(first.value),
          label(last.value),
        )}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={frame.left}
              x2={frame.right}
              y1={y(tick)}
              y2={y(tick)}
              className={tick === low ? styles.base : styles.grid}
            />
            <text x={large ? 0 : 4} y={y(tick) + 4} className={styles.text}>
              {label(tick)}
            </text>
          </g>
        ))}
        <polyline
          points={points.map((p) => `${x(p.time)},${y(p.value)}`).join(" ")}
          className={styles.line}
        />
        {points.map((p, index) => (
          <circle
            key={`${p.date}-${index}`}
            cx={x(p.time)}
            cy={y(p.value)}
            r={index === points.length - 1 ? 6 : 5}
            className={
              index === points.length - 1 ? styles.lastPoint : styles.point
            }
          />
        ))}
        {points.map((p, index) =>
          labelled.has(index) ? (
            <text key={`${p.date}-${index}`} x={x(p.time)} y={y(p.value) - 14} textAnchor="middle" className={styles.value}>
              {number.format(p.value)}
            </text>
          ) : null,
        )}
        {axis.map((item) => (
          <text
            key={item.x}
            x={item.x}
            y={frame.height - 10}
            textAnchor="middle"
            className={styles.text}
          >
            {item.text}
          </text>
        ))}
      </svg>
    </figure>
  );
}
