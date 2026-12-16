import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Blob } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { ageFrom, parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { AdBanner } from "@/features/ads/AdBanner";
import { bannerFor } from "@/features/ads/campaigns";
import { formatAge } from "@/features/animals/format-age";
import { PetCard } from "@/features/animals/PetCard";
import { AppShell } from "@/features/shell/AppShell";
import { ShellHeader } from "@/features/shell/ShellHeader";
import { getMessages } from "@/i18n";
import { getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./page.module.css";

const t = getMessages().myPets;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Mis mascotas (M-01): los animales con los que la persona tiene un vínculo activo. */
export default function MyPetsPage() {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<p>{getMessages().ui.loading}</p>}>
        <MyPets />
      </Suspense>
    </AppShell>
  );
}

async function MyPets() {
  const user = await requireUser("/mis-mascotas");
  const [animals, timeZone] = await Promise.all([listMyAnimals(), getMyTimeZone(user.id)]);
  const today = todayIn(timeZone);
  const title = (
    <>
      {t.titleStart} <span className={styles.accent}>{t.titleAccent}</span>
    </>
  );

  if (animals.length === 0) {
    const banner = bannerFor("petsEmpty", toIsoDate(today));
    return (
      <>
        <ShellHeader title={title} />
        <section className={styles.empty} aria-labelledby="empty-title">
          <div className={styles.emptyArt} aria-hidden="true">
            <Blob tone="amberSoft" shape={3} className={styles.emptyBlob} />
            <span className={`${styles.emptySpark} ${styles.emptySpark1}`} />
            <span className={`${styles.emptySpark} ${styles.emptySpark2}`} />
            <span className={`${styles.emptyIcon} ${styles.emptyIconLg}`}>
              <Icon name="cat" />
            </span>
            <span className={`${styles.emptyIcon} ${styles.emptyIconSm}`}>
              <Icon name="dog" />
            </span>
          </div>
          <h2 id="empty-title" className={styles.emptyTitle}>
            {t.emptyTitle}
          </h2>
          <p className={styles.emptyText}>{t.emptyDescription}</p>
          <ButtonLink href="/mis-mascotas/nueva">
            <Icon name="plus" />
            {t.add}
          </ButtonLink>
        </section>
        {banner ? <AdBanner campaign={banner} className={styles.emptyBanner} /> : null}
      </>
    );
  }

  return (
    <>
      <ShellHeader title={title} subtitle={<span className={styles.desktopOnly}>{t.count(animals.length)}</span>} />
      <div className={styles.addTop}>
        <ButtonLink href="/mis-mascotas/nueva">
          <Icon name="plus" />
          {t.add}
        </ButtonLink>
      </div>
      <ul role="list" aria-label={t.listLabel} className={styles.grid}>
        {animals.map((animal, index) => {
          const age = ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today);
          return (
            <PetCard
              key={animal.id}
              animal={animal}
              age={age.kind === "unknown" ? null : formatAge(age)}
              featured={index === 0}
            />
          );
        })}
      </ul>
      <div className={styles.addBottom}>
        <ButtonLink href="/mis-mascotas/nueva" block>
          <Icon name="plus" />
          {t.add}
        </ButtonLink>
      </div>
    </>
  );
}
