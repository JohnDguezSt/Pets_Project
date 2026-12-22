import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Blob, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { ageFrom, parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { formatAge } from "@/features/animals/format-age";
import { PetCard, PetCardSkeleton } from "@/features/animals/PetCard";
import { Celebrations } from "@/features/celebrations/Celebrations";
import { listCelebrations } from "@/features/celebrations/list";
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
      <Suspense fallback={<MyPetsLoading />}>
        <MyPets />
      </Suspense>
    </AppShell>
  );
}

const title = (
  <>
    {t.titleStart} <span className={styles.accent}>{t.titleAccent}</span>
  </>
);

function AddButton({ block = false }: { block?: boolean }) {
  return (
    <ButtonLink href="/mis-mascotas/nueva" block={block}>
      <Icon name="plus" />
      {t.add}
    </ButtonLink>
  );
}

/** Mientras llegan las mascotas (maqueta, sección 12): todo lo demás ya está. */
function MyPetsLoading() {
  return (
    <>
      <ShellHeader
        title={title}
        subtitle={
          <span className={styles.desktopOnly}>
            <Skeleton shape="line" width="11rem" />
          </span>
        }
      />
      <div className={styles.addTop}>
        <AddButton />
      </div>
      <Loading label={getMessages().ui.loadingPets} className={`${styles.grid} ${styles.loadingGrid}`}>
        <PetCardSkeleton featured widths={["45%", "25%"]} />
        <PetCardSkeleton widths={["70%", "40%"]} />
        <PetCardSkeleton widths={["60%", "45%"]} />
        <PetCardSkeleton widths={["55%", "45%"]} />
        <PetCardSkeleton widths={["65%", "30%"]} />
      </Loading>
      <div className={styles.addBottom}>
        <AddButton block />
      </div>
    </>
  );
}

async function MyPets() {
  const user = await requireUser("/mis-mascotas");
  const [animals, timeZone] = await Promise.all([listMyAnimals(), getMyTimeZone(user.id)]);
  const today = todayIn(timeZone);

  if (animals.length === 0) {
    return (
      <>
        <ShellHeader title={title} />
        <section className={`${styles.empty} ${appear}`} aria-labelledby="empty-title">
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
          <AddButton />
        </section>
        <AdSlot slot="petsEmpty" today={toIsoDate(today)} className={styles.emptyBanner} />
      </>
    );
  }

  const celebrations = await listCelebrations(animals, today);
  return (
    <>
      <Celebrations items={celebrations} />
      <ShellHeader title={title} subtitle={<span className={styles.desktopOnly}>{t.count(animals.length)}</span>} />
      <div className={styles.addTop}>
        <AddButton />
      </div>
      <ul role="list" aria-label={t.listLabel} className={`${styles.grid} enterList`}>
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
        <AddButton block />
      </div>
    </>
  );
}
