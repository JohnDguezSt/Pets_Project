import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import styles from "./Home.module.css";

/**
 * Lo primero de Inicio (maqueta limpia, 28 dic 2026): el lugar de la
 * ilustración 3D, sobre el cielo (HomeSky), y «lo que sigue». La ilustración aún no existe: su contorno
 * punteado guarda el lugar.
 */
export function HomeStage({ children }: { children: ReactNode }) {
  return (
    <div className={styles.stage}>
      <div className={`${styles.illustration} grain`} aria-hidden="true">
        <Icon name="dog" className={styles.dog} />
        <Icon name="cat" className={styles.cat} />
      </div>
      <div className={styles.stageCard}>{children}</div>
    </div>
  );
}
