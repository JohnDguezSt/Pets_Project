import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Blob, ScreenMotion } from "@/design-system/patterns";
import { Brand } from "@/features/shell/Brand";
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
    <ScreenMotion>
      <main className={`${styles.welcome} toneInk`}>
        <Blob tone="amber" shape={1} className={styles.welcomeBlobAmber} />
        <Blob tone="teal" shape={2} className={styles.welcomeBlobTeal} />
        <div className={styles.welcomeInner}>
          <Brand className={styles.welcomeBrand} />
          <h1 className={styles.welcomeTitle}>{t.welcomeTitle}</h1>
          <p className={styles.welcomeIntro}>{t.welcomeIntro}</p>
          <div className={styles.welcomeArt} aria-hidden="true">
            <span className={`${styles.artCircle} ${styles.artLg}`}>
              <Icon name="dog" />
            </span>
            <span className={`${styles.artCircle} ${styles.artSm}`}>
              <Icon name="cat" />
            </span>
          </div>
          <div className={styles.welcomeActions}>
            <Link href="/entrar" className={styles.haveAccount}>
              {t.haveAccount}
            </Link>
            {/* En móvil es solo la flecha; en escritorio se lee «Crear cuenta». */}
            <Link href="/crear-cuenta" className={styles.start}>
              <span className={styles.startLabel}>{t.start}</span>
              <Icon name="arrowRight" />
            </Link>
          </div>
        </div>
      </main>
    </ScreenMotion>
  );
}
