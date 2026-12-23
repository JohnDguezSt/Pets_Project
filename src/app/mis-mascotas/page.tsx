import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Blob, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { ageFrom, parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { formatAge } from "@/features/animals/format-age";
import { PetList, PetListSkeleton } from "@/features/animals/PetList";
import { PetMosaic, PetMosaicSkeleton } from "@/features/animals/PetMosaic";
import { parsePetsView, PETS_VIEW_COOKIE, type PetsView } from "@/features/animals/pets-view";
import { PetsViews } from "@/features/animals/PetsViews";
import { Celebrations } from "@/features/celebrations/Celebrations";
import { listCelebrations } from "@/features/celebrations/list";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import farewell from "@/features/farewell/Farewell.module.css";
import { AppShell } from "@/features/shell/AppShell";
import { ShellHeader } from "@/features/shell/ShellHeader";
import { getMessages } from "@/i18n";
import { type AnimalSummary, countMyPastAnimals, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./page.module.css";

const t = getMessages().myPets;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Mis mascotas (M-01): los animales con los que la persona tiene un vínculo activo. */
export default function MyPetsPage({ searchParams }: PageProps<"/mis-mascotas">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<MyPetsLoading view="mosaic" />}>
        <MyPetsInChosenView searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

/** Lee la vista elegida antes que los datos, para que el esqueleto ya sea el de esa vista. */
type Props = Pick<PageProps<"/mis-mascotas">, "searchParams">;

async function MyPetsInChosenView({ searchParams }: Props) {
  const view = parsePetsView((await cookies()).get(PETS_VIEW_COOKIE)?.value);
  return (
    <Suspense fallback={<MyPetsLoading view={view} />}>
      <MyPets view={view} searchParams={searchParams} />
    </Suspense>
  );
}

const title = (
  <>
    {t.titleStart} <span className={styles.accent}>{t.titleAccent}</span>
  </>
);

/** «Registrar mascota»; junto al selector, en móvil queda solo el +. */
function AddButton({ compact = false }: { compact?: boolean }) {
  return (
    <ButtonLink href="/mis-mascotas/nueva" className={compact ? styles.addCompact : undefined}>
      <Icon name="plus" />
      <span className={compact ? styles.addLabel : undefined}>{t.add}</span>
    </ButtonLink>
  );
}

/** Mientras llegan las mascotas (maqueta, sección 12): todo lo demás ya está. */
function MyPetsLoading({ view }: { view: PetsView }) {
  return (
    <>
      <ShellHeader title={title} subtitle={<Skeleton shape="line" width="11rem" />} />
      <PetsViews
        initial={view}
        action={<AddButton compact />}
        mosaic={
          <Loading label={getMessages().ui.loadingPets}>
            <PetMosaicSkeleton />
          </Loading>
        }
        list={
          <Loading label={getMessages().ui.loadingPets}>
            <PetListSkeleton />
          </Loading>
        }
      />
    </>
  );
}

async function MyPets({ view, searchParams }: Props & { view: PetsView }) {
  const user = await requireUser("/mis-mascotas");
  const [animals, timeZone, past, query] = await Promise.all([
    listMyAnimals(),
    getMyTimeZone(user.id),
    countMyPastAnimals(),
    searchParams,
  ]);
  const today = todayIn(timeZone);
  const texts = getMessages().farewell.past;
  // Quienes ya no están: un enlace discreto, solo si hay alguien.
  const pastLink =
    past > 0 ? (
      <Link href="/mis-mascotas/anteriores" className={farewell.quiet}>
        <Icon name="heart" />
        {texts.link(past)}
      </Link>
    ) : null;

  if (animals.length === 0) {
    return (
      <>
        <ShellHeader title={title} subtitle={pastLink} />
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

  const ageOf = (animal: AnimalSummary) => {
    const age = ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today);
    return age.kind === "unknown" ? null : formatAge(age, { short: true });
  };

  const celebrations = await listCelebrations(animals, today);
  const back = animals.find((animal) => animal.id === query.volvio);
  return (
    <>
      <Celebrations items={celebrations} />
      <ShellHeader
        title={title}
        subtitle={
          <span className={farewell.counts}>
            {t.count(animals.length)}
            {pastLink}
          </span>
        }
      />
      <PetsViews
        initial={view}
        action={<AddButton compact />}
        mosaic={<PetMosaic animals={animals} ageOf={ageOf} />}
        list={<PetList animals={animals} ageOf={ageOf} />}
      />
      <ArrivalToast message={back ? texts.restored(back.name) : null} />
    </>
  );
}
