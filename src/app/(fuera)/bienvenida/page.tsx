import { Icon } from "@/design-system/icons";
import { FormLink } from "@/features/forms/FormShell";
import { OutsidePage, outsideActions } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";
import styles from "./page.module.css";

/**
 * Bienvenida sin sesión. Se ve en «/»: el proxy (src/proxy.ts) sirve esta
 * página cuando no hay sesión, así Inicio puede mostrar su estructura al
 * instante sin esperar a saber quién entra.
 */
export default function WelcomePage() {
  const t = getMessages().home;
  return (
    <OutsidePage
      kind="welcome"
      title={t.welcomeTitle}
      text={t.welcomeIntro}
      after={
        <ul role="list" className={`${styles.points} enterList`}>
          {t.welcomePoints.map(({ icon, title, text }) => (
            <li key={title} className={styles.point}>
              <span className={styles.icon} aria-hidden="true">
                <Icon name={icon} />
              </span>
              <div>
                <h2 className={styles.title}>{title}</h2>
                <p className={styles.text}>{text}</p>
              </div>
            </li>
          ))}
        </ul>
      }
    >
        <div className={outsideActions}>
          <FormLink look="main" href="/crear-cuenta">
            {t.start}
            <Icon name="arrowRight" />
          </FormLink>
          <FormLink look="outline" href="/entrar">
            {t.haveAccount}
          </FormLink>
        </div>
    </OutsidePage>
  );
}
