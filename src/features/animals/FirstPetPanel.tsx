import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { PetsScene } from "./PetsScene";
import styles from "./FirstPetPanel.module.css";

/** Mis mascotas sin ninguna: el paisaje apoyado en la invitación a registrar la primera. */
export function FirstPetPanel() {
  const t = getMessages().myPets;
  return (
    <section className={styles.panel} aria-labelledby="first-pet">
      <PetsScene of="first" />
      <div className={styles.card}>
        <h2 id="first-pet" className={styles.title}>
          {t.first.title}
        </h2>
        <p>{t.first.text}</p>
        <ButtonLink href="/mis-mascotas/nueva" variant="next" block className={styles.button}>
          <Icon name="plus" />
          {t.add}
        </ButtonLink>
      </div>
    </section>
  );
}
