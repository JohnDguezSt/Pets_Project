import { Icon } from "@/design-system/icons";
import { Block } from "@/design-system/patterns";
import { FormLink } from "@/features/forms/FormShell";
import { ArtDot } from "@/features/health/EntryRow";
import { Hero, heroActions, OutsidePage } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";
import styles from "./page.module.css";

const tones = ["tint", "accent", "cool"] as const;

/**
 * Bienvenida sin sesión. Se ve en «/»: el proxy (src/proxy.ts) sirve esta
 * página cuando no hay sesión, así Inicio puede mostrar su estructura al
 * instante sin esperar a saber quién entra.
 */
export default function WelcomePage() {
  const t = getMessages().home;
  return (
    <OutsidePage kind="welcome">
      <Hero art={["dog", "cat", "rabbit"]} title={t.welcomeTitle} text={t.welcomeIntro}>
        <div className={heroActions}>
          <FormLink look="solid" href="/crear-cuenta">
            {t.start}
            <Icon name="arrowRight" />
          </FormLink>
          <FormLink look="outline" href="/entrar">
            {t.haveAccount}
          </FormLink>
        </div>
      </Hero>
      <ul role="list" className={`${styles.points} enterList`}>
        {t.welcomePoints.map(({ icon, title, text }, index) => (
          <li key={title}>
            <Block tone={tones[index]} className={styles.point}>
              <ArtDot icon={icon} large />
              <div>
                <h2 className={styles.title}>{title}</h2>
                <p className={styles.text}>{text}</p>
              </div>
            </Block>
          </li>
        ))}
      </ul>
    </OutsidePage>
  );
}
