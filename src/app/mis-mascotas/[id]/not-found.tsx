import { ButtonLink } from "@/design-system/primitives";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import styles from "./not-found.module.css";

/** Igual si el animal no existe o si no es de la persona: no se revela cuál de las dos. */
export default function AnimalNotFound() {
  const t = getMessages().animalProfile;
  return (
    <AppShell current="pets" tabBar>
      <div className={styles.box}>
        <h1 className={styles.title}>{t.notFoundTitle}</h1>
        <p className={styles.text}>{t.notFound}</p>
        <ButtonLink href="/mis-mascotas" variant="secondary">
          {t.back}
        </ButtonLink>
      </div>
    </AppShell>
  );
}
