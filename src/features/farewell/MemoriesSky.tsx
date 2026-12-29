import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import styles from "./MemoriesSky.module.css";

/** El cielo de «Recuerdos» no sigue la hora: noche con estrellas para quienes fallecieron y mañana clara para quienes fueron adoptados. */
export function MemoriesSky() {
  return (
    <div className={styles.skies}>
      <div className={styles.night}>
        <HomeSky at="night" place="memories" />
      </div>
      <div className={styles.day}>
        <HomeSky at="morning" place="memories" />
      </div>
      <SkyClock />
    </div>
  );
}
