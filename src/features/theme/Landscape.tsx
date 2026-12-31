import styles from "./Landscape.module.css";

/** Una combinación como paisaje. Colores del `data-colors` más cercano. */
export function Landscape({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 100 100" focusable="false">
      <defs>
        {(["sun", "back", "front"] as const).map((part) => (
          <linearGradient key={part} id={`${id}${part}`} x1="0" y1="0" x2="0" y2="1">
            <stop className={styles[part]} />
            <stop offset="1" className={styles[`${part}Low`]} />
          </linearGradient>
        ))}
      </defs>
      <circle cx="66" cy="36" r="14" fill={`url(#${id}sun)`} />
      <path d="M0 60C22 40 44 46 62 58S88 66 100 54V100H0Z" fill={`url(#${id}back)`} />
      <path d="M0 74C26 56 50 64 66 72S90 76 100 68V100H0Z" fill={`url(#${id}front)`} />
    </svg>
  );
}
