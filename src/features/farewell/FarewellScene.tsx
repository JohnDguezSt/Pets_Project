import { Icon, type IconName } from "@/design-system/icons";
import { DiaryScene } from "@/features/diary/DiaryScene";
import { artSrc } from "@/features/health/CareArt";
import styles from "./FarewellScene.module.css";

/** Unas cuantas estrellas, quietas, en lo alto: [x, y, radio] en un cielo de 340 × 190. */
const stars = [
  [24, 92, 1], [52, 20, 1.2], [88, 128, 0.9], [112, 44, 0.8], [150, 16, 1.1], [171, 78, 0.8], [204, 34, 1.3], [226, 118, 1],
  [248, 62, 0.8], [276, 22, 1], [292, 96, 1.3], [318, 50, 0.9], [326, 142, 1], [18, 150, 0.8], [132, 104, 1.1], [190, 146, 0.8],
] as const;

/** Una noche tranquila: su foto entre dos velas y, cuando cabe, su nombre y sus años (maqueta aprobada el 1 ene 2027). */
export function FarewellScene({ name, years, photo, icon }: { name: string; years: string | null; photo?: string; icon: IconName }) {
  const candle = (side: "start" | "end") => (
    // Ya viene en WebP y a su medida.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={artSrc("candle")} alt="" width={320} height={320} className={styles.candle} data-side={side} />
  );
  return (
    <DiaryScene pet={null} shape="side" className={styles.scene}>
      <svg viewBox="0 0 340 190" preserveAspectRatio="xMidYMin slice" className={styles.stars} focusable="false">
        {stars.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} />
        ))}
      </svg>
      <div className={styles.who}>
        <b>{name}</b>
        {years ? (
          <span key={years} className="enterCalm">
            {years}
          </span>
        ) : null}
      </div>
      {candle("start")}
      {candle("end")}
      <span className={styles.frame}>
        {photo ? (
          // Foto privada: no pasa por la optimización de Next.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" />
        ) : (
          <Icon name={icon} />
        )}
      </span>
    </DiaryScene>
  );
}
