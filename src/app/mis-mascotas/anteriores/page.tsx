import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { lifeYears } from "@/domain/animals/remembrance";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { ArchivedCard } from "@/features/farewell/ArchivedCard";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import styles from "@/features/farewell/Farewell.module.css";
import { PastBody } from "@/features/farewell/PastCard";
import { themOf } from "@/features/farewell/them";
import { formatRecordDate } from "@/features/health/format";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyTimeZone, listMyPastAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";

const texts = getMessages().farewell;
const t = texts.past;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** «Ya no están contigo»: quienes fallecieron y quienes se archivaron. */
export default function PastPetsPage(props: PageProps<"/mis-mascotas/anteriores">) {
  return (
    <AppShell current="pets" tabBar calm>
      <ScreenBar back={{ href: "/mis-mascotas", label: t.back }}>{t.title}</ScreenBar>
      <Suspense
        fallback={
          <Loading label={getMessages().ui.loadingPets} className={styles.two}>
            <Skeleton className={styles.pastSkeleton} />
            <Skeleton className={styles.pastSkeleton} />
          </Loading>
        }
      >
        <PastPets {...props} />
      </Suspense>
    </AppShell>
  );
}

async function PastPets({ searchParams }: PageProps<"/mis-mascotas/anteriores">) {
  const user = await requireUser("/mis-mascotas/anteriores");
  const [animals, timeZone, query] = await Promise.all([listMyPastAnimals(), getMyTimeZone(user.id), searchParams]);
  if (animals.length === 0) {
    return (
      <div className={`${styles.empty} enterCalm`}>
        <h2 className={styles.cardTitle}>{t.emptyTitle}</h2>
        <p className={styles.muted}>{t.emptyText}</p>
        <ButtonLink href="/mis-mascotas" variant="secondary">
          {t.emptyAction}
        </ButtonLink>
        <AddLink first />
      </div>
    );
  }

  const today = toIsoDate(todayIn(timeZone));
  const archivedLine = (instant: string | null) => {
    if (!instant) return null;
    const day = toIsoDate(todayIn(timeZone, new Date(instant)));
    return day === today ? t.archivedToday : t.archivedOn(formatRecordDate(day, "day", "short"));
  };
  const remembered = animals.filter((animal) => animal.status === "deceased");
  const archived = animals.filter((animal) => animal.status === "archived");
  const justArchived = archived.find((animal) => animal.id === query.archivada);

  return (
    <div className={`${styles.pastSection} enterCalm`}>
      <div className={styles.two}>
        <ArrivalToast message={justArchived ? texts.archived(justArchived.name) : null} />
        {remembered.length > 0 ? (
          <Section title={t.remembered}>
            {remembered.map((animal) => (
              <li key={animal.id}>
                <Link href={`/mis-mascotas/${animal.id}`} className={styles.past}>
                  <PastBody animal={animal} line={lifeYears(animal.birthDate, animal.deceasedOn)} />
                </Link>
              </li>
            ))}
          </Section>
        ) : null}
        {archived.length > 0 ? (
          <Section title={t.archived}>
            {archived.map((animal) => (
              <li key={animal.id}>
                <ArchivedCard animalId={animal.id} name={animal.name} them={themOf(animal)}>
                  <PastBody animal={animal} line={archivedLine(animal.archivedAt)} />
                </ArchivedCard>
              </li>
            ))}
          </Section>
        ) : null}
      </div>
      <AddLink />
    </div>
  );
}

/** Para quien falleció sin haber estado en la app. */
function AddLink({ first = false }: { first?: boolean }) {
  return (
    <Link href="/mis-mascotas/anteriores/agregar" className={styles.quiet}>
      <Icon name={first ? "heart" : "plus"} />
      {first ? t.addFirst : t.add}
    </Link>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.pastSection} aria-label={title}>
      <h2 className={styles.heading}>{title}</h2>
      <ul role="list" className={styles.pastList}>
        {children}
      </ul>
    </section>
  );
}
