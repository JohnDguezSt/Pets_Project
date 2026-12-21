import { getMessages, locale } from "@/i18n";
import type { HealthRecord, WeightDetails } from "@/server/health";
import { formatAxisMonth, formatRecordDate, gramsTo } from "./format";
import styles from "./WeightChart.module.css";

const W = 320;
const H = 190;
const LEFT = 44;
const RIGHT = 312;
const TOP = 20;
const BOTTOM = 160;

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
}: {
  name: string;
  weights: readonly HealthRecord[];
  unit: WeightDetails["unit"];
}) {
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
    LEFT + ((time - first.time) / span) * (RIGHT - LEFT);
  const y = (value: number) =>
    BOTTOM - ((value - low) / (high - low)) * (BOTTOM - TOP);
  const label = (value: number) => `${number.format(value)} ${t.units[unit]}`;

  // Hasta 4 meses en el eje, repartidos entre los puntos, sin repetir.
  const axis: { x: number; text: string }[] = [];
  const picks = Math.min(4, points.length);
  for (let i = 0; i < picks; i++) {
    const point = points[Math.round((i * (points.length - 1)) / (picks - 1))]!;
    const text = formatAxisMonth(point.date);
    if (!axis.some((item) => item.text === text))
      axis.push({ x: x(point.time), text });
  }

  return (
    <figure className={styles.box}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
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
              x1={LEFT}
              x2={RIGHT}
              y1={y(tick)}
              y2={y(tick)}
              className={tick === low ? styles.base : styles.grid}
            />
            <text x={4} y={y(tick) + 4} className={styles.text}>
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
        {axis.map((item) => (
          <text
            key={item.text}
            x={item.x}
            y={H - 10}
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
