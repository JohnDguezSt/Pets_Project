import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import styles from "./Home.module.css";

/** La colina de cada tamaño: dos lomas, la suave detrás. Solo se estira a lo ancho. */
const hills = [
  {
    size: "phone",
    box: "0 0 360 330",
    soft: "M0 196C60 150 130 158 200 186S310 214 360 172V290C300 316 240 288 170 296S50 316 0 292Z",
    hill: "M0 226C70 186 140 196 214 214S320 236 360 204V282C300 306 240 278 170 286S50 306 0 282Z",
  },
  {
    size: "tablet",
    box: "0 0 820 460",
    soft: "M0 250C140 170 320 190 480 238S700 280 820 200V390C700 430 540 384 380 394S120 430 0 396Z",
    hill: "M0 300C140 230 330 250 490 288S710 320 820 256V376C700 416 540 370 380 380S120 416 0 382Z",
  },
  {
    size: "desktop",
    box: "240 0 1200 520",
    soft: "M240 270C420 180 640 210 860 262S1240 300 1440 200V432C1240 486 1040 420 800 440S440 480 240 440Z",
    hill: "M240 330C440 250 660 280 880 316S1260 346 1440 270V416C1240 470 1040 404 800 424S440 464 240 424Z",
  },
] as const;

/**
 * Lo primero de Inicio (maqueta limpia, 28 dic 2026): la colina, el lugar de la
 * ilustración 3D y «lo que sigue». La ilustración aún no existe: su contorno
 * punteado guarda el lugar.
 */
export function HomeStage({ children }: { children: ReactNode }) {
  return (
    <div className={styles.stage}>
      {hills.map(({ size, box, soft, hill }) => (
        <svg key={size} data-size={size} viewBox={box} preserveAspectRatio="none" className={styles.hill} aria-hidden="true" focusable="false">
          <path data-tone="soft" d={soft} />
          <path d={hill} />
        </svg>
      ))}
      <div className={styles.illustration} aria-hidden="true">
        <Icon name="dog" className={styles.dog} />
        <Icon name="cat" className={styles.cat} />
      </div>
      <div className={styles.stageCard}>{children}</div>
    </div>
  );
}
