import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { appear, InfoName, ScreenMotion } from "@/design-system/patterns";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { getMessages } from "@/i18n";
import { getCurrentUser } from "@/server/auth";
import { AccountHub } from "./AccountHub";
import styles from "./Account.module.css";
import { CardsLoading } from "./CardsLoading";
import { familyCast } from "./family";
import { type AccountSection, sections } from "./sections";

/**
 * Una sección de Cuenta, dentro de `AccountFrame`. En celular, su título con
 * «Volver» sobre el cielo y una de sus mascotas asomada a la primera tarjeta; en
 * lo demás, solo las tarjetas: el título lo dice la pestaña. `/cuenta` (`hub`)
 * es, en celular, el menú con quién eres; en lo demás, Perfil.
 */
export function AccountScreen({ section, hub = false, children }: { section: AccountSection; hub?: boolean; children: ReactNode }) {
  const t = getMessages().account;
  const { title, hint } = t.sections[section];
  const SectionTitle = hub ? "h2" : "h1";
  return (
    <ScreenMotion>
      {/* `data-screen`: lo que cambia al volver con el navegador (BackMotion). */}
      <div data-screen="" className={styles.screen}>
        {hub ? <AccountHub /> : null}
        <div className={hub ? `${styles.content} ${styles.notOnPhone}` : styles.content}>
          <div className={styles.head}>
            {hub ? null : (
              <Link href="/cuenta" className={styles.back} aria-label={t.back}>
                <Icon name="arrowLeft" />
              </Link>
            )}
            <SectionTitle className={styles.title}>{title}</SectionTitle>
            {section === "profile" ? null : <p className={styles.headHint}>{hint}</p>}
          </div>
          <Suspense fallback={<CardsLoading />}>
            {hub ? null : <SectionPet turn={sections.findIndex(({ key }) => key === section)} />}
            <div className={`${styles.cards} ${appear}`}>{children}</div>
          </Suspense>
        </div>
      </div>
    </ScreenMotion>
  );
}

/** Solo en celular: una distinta en cada sección, si hay varias. */
async function SectionPet({ turn }: { turn: number }) {
  const user = await getCurrentUser();
  const cast = user ? await familyCast(user.id) : [];
  const one = cast[turn % cast.length];
  return one ? (
    <span className={styles.pet} aria-hidden="true">
      <CharacterImage character={one.character} />
    </span>
  ) : null;
}

/** Tarjeta de una sección, con su icono y su título. `info`: la explicación, en un globo. */
export function AccountCard({ icon, title, info, children }: { icon: IconName; title: string; info?: string; children: ReactNode }) {
  return (
    <section className={styles.card} aria-label={title}>
      <h2 className={styles.cardTitle}>
        <span className={styles.cardIcon} aria-hidden="true">
          <Icon name={icon} />
        </span>
        {info ? <InfoName name={title} label={getMessages().account.moreAbout(title)} text={info} /> : title}
      </h2>
      {children}
    </section>
  );
}

/** Algo que aún no existe se dice así, sin fingir un control. */
export function SoonTag() {
  return <span className={styles.soon}>{getMessages().nav.soon}</span>;
}

/** Renglones informativos: icono, qué es y su aclaración. */
export function InfoList({ rows }: { rows: readonly { icon: IconName; title: string; hint: string; soon?: boolean }[] }) {
  return (
    <ul role="list" className={styles.info}>
      {rows.map(({ icon, title, hint, soon }) => (
        <li key={title}>
          <span className={styles.infoIcon} aria-hidden="true">
            <Icon name={icon} />
          </span>
          <span className={styles.infoText}>
            <b>{title}</b>
            {hint}
          </span>
          {soon ? <SoonTag /> : null}
        </li>
      ))}
    </ul>
  );
}
