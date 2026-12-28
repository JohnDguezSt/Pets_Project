import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { type CastMember, lineUp } from "@/features/characters/cast";
import { CharacterGroup, type Stage } from "@/features/characters/CharacterGroup";
import { joinList } from "@/features/treatments/format";
import styles from "./Home.module.css";

const MOST = 3;

const stages = [
  { size: "phone", width: 312, height: 150, most: MOST, air: 10 },
  { size: "tablet", width: 330, height: 190, most: MOST, air: 6 },
  { size: "desktop", width: 460, height: 236, most: MOST, air: 6 },
] as const satisfies readonly Stage[];

/**
 * Lo primero de Inicio (maqueta limpia, 28 dic 2026): los personajes de sus
 * mascotas, sobre el cielo (HomeSky), y «lo que sigue». En celular se asoman
 * sobre esa tarjeta; en lo demás, sobre una barra con sus nombres. Si ninguna
 * tiene personaje, un contorno punteado guarda el lugar. Sin `cast`, aún cargan.
 */
export function HomeStage({ cast, children }: { cast?: readonly CastMember[]; children: ReactNode }) {
  const shown = cast?.slice(0, MOST) ?? [];
  return (
    <div className={styles.stage} data-cast={!cast || shown.length > 0 || undefined}>
      {shown.length > 0 || !cast ? (
        <div className={styles.cast} aria-hidden="true">
          <div key={shown.map((one) => one.character).join()} className={styles.castScene}>
            {shown.length > 0 ? <CharacterGroup cast={shown} stages={stages} /> : null}
          </div>
          <p className={styles.castNames}>{joinList(lineUp(shown).map((one) => one.name))}</p>
        </div>
      ) : (
        <div className={`${styles.illustration} grain`} aria-hidden="true">
          <Icon name="dog" className={styles.dog} />
          <Icon name="cat" className={styles.cat} />
        </div>
      )}
      <div className={styles.stageCard}>{children}</div>
    </div>
  );
}
