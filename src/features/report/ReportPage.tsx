import type { ReportData } from "./data";
import { type Op, PAGE } from "./layout";
import { PHOTO_TONE, previewFont } from "./pdf";

/** Una hoja de la ficha dibujada con las mismas posiciones y letras que el PDF. */
export function ReportPage({ ops, data, label, className }: { ops: Op[]; data: ReportData; label: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} role="img" aria-label={label} className={className}>
      <rect width={PAGE.width} height={PAGE.height} fill="#fff" />
      {ops.map((op, index) => {
        if (op.type === "box") {
          return <rect key={index} x={op.x} y={op.y} width={op.width} height={op.height} rx={op.radius} fill={op.color} />;
        }
        if (op.type === "text") {
          return (
            <text key={index} x={op.x} y={op.y} fontSize={op.size} fontFamily={previewFont(op.font)} fill={op.color}>
              {op.text}
            </text>
          );
        }
        const middle = op.size / 2;
        return (
          <g key={index} transform={`translate(${op.x} ${op.y})`}>
            <clipPath id="ficha-foto">
              <rect width={op.size} height={op.size} rx={op.radius} />
            </clipPath>
            <rect width={op.size} height={op.size} rx={op.radius} fill={PHOTO_TONE} />
            {data.photoUrl ? (
              <image
                href={data.photoUrl}
                width={op.size}
                height={op.size}
                preserveAspectRatio="xMidYMid slice"
                clipPath="url(#ficha-foto)"
              />
            ) : (
              <text x={middle} y={middle + op.size * 0.19} textAnchor="middle" fontSize={op.size * 0.55} fontFamily={previewFont("name")} fill="#17172b">
                {data.initial}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
