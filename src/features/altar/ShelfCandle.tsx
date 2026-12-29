import { type CSSProperties, useId } from "react";
import type { Flower } from "@/domain/animals/altar";
import { Bouquet, Candle } from "./drawings";
import styles from "./Altar.module.css";

/** Una vela de pie, con el mismo dibujo y la misma luz que en el altar. Decorativa. */
export function ShelfCandle({ height, lit, beat, className }: { height: number; lit: boolean; beat: number; className?: string }) {
  const halo = useId();
  const top = height + 46;
  return (
    <svg
      className={className ? `${styles.standing} ${className}` : styles.standing}
      viewBox={`-29 ${-top} 58 ${top}`}
      style={{ "--candle": top / 16, "--beat": beat } as CSSProperties}
      data-lit={lit || undefined}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={halo}>
          <stop offset="0" stopColor="#ffd27a" stopOpacity=".85" />
          <stop offset=".22" stopColor="#ffad32" stopOpacity=".42" />
          <stop offset=".55" stopColor="#ff9a1f" stopOpacity=".14" />
          <stop offset="1" stopColor="#ff9a1f" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className={styles.halo} cy={-height - 22} r="96" fill={`url(#${halo})`} />
      <Candle height={height} lit={lit} />
    </svg>
  );
}

/** Un florero suelto, con las flores de su altar. Decorativo. */
export function ShelfBouquet({ flower, mirror, className }: { flower: Flower; mirror?: boolean; className?: string }) {
  return (
    <svg className={className ? `${styles.standing} ${className}` : styles.standing} viewBox="-56 -102 112 102" aria-hidden="true">
      <Bouquet flower={flower} mirror={mirror} />
    </svg>
  );
}
