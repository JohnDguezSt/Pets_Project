import type { Metadata } from "next";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { Loading, Skeleton } from "@/design-system/patterns";
import { AgendaView } from "@/features/agenda/AgendaView";
import { buildAgenda } from "@/features/agenda/model";
import { zonedToUtc } from "@/features/agenda/zoned";
import { upcomingVaccines } from "@/features/health/summary";
import { AppShell } from "@/features/shell/AppShell";
import { addDays } from "@/features/treatments/schemas";
import { getMessages } from "@/i18n";
import { listAgendaDoses, listMyTutorAnimalIds } from "@/server/agenda";
import { getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listMyActiveVaccines } from "@/server/health";
import { listMyActiveTreatments } from "@/server/treatments";
import { ActiveTreatmentsCard } from "@/features/treatments/CareList";
import styles from "./page.module.css";

const t = getMessages().agenda;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Agenda (maqueta, sección 16): Hoy y Próximos de todas las mascotas, con filtro. */
export default function AgendaPage(props: PageProps<"/agenda">) {
  return (
    <AppShell current="agenda" tabBar>
      <div className={styles.page}>
        <h1 className={styles.title}>{t.title}</h1>
        <Suspense fallback={<AgendaLoading />}>
          <Agenda {...props} />
        </Suspense>
      </div>
    </AppShell>
  );
}

function AgendaLoading() {
  return (
    <Loading label={getMessages().ui.loading} className={styles.loading}>
      <Skeleton shape="line" width="40%" />
      <Skeleton className={styles.tabsSkeleton} />
      <Skeleton className={styles.cardSkeleton} />
      <Skeleton className={styles.cardSkeleton} />
    </Loading>
  );
}

async function Agenda({ searchParams }: PageProps<"/agenda">) {
  const user = await requireUser("/agenda");
  const [timeZone, query] = await Promise.all([getMyTimeZone(user.id), searchParams]);
  const today = toIsoDate(todayIn(timeZone));
  const from = zonedToUtc(today, "00:00", timeZone);
  const to = zonedToUtc(addDays(today, 15), "00:00", timeZone);
  const [animals, tutorOf, doses, vaccines, treatments] = await Promise.all([
    listMyAnimals(),
    listMyTutorAnimalIds(),
    listAgendaDoses(from, to),
    listMyActiveVaccines(),
    listMyActiveTreatments(),
  ]);

  const data = buildAgenda({
    doses,
    vaccines: upcomingVaccines(vaccines, today),
    animals: animals
      .map((animal) => ({
        id: animal.id,
        name: animal.name,
        careGroup: animal.careGroup,
        canMark: tutorOf.has(animal.id),
        photoUrl: animal.photoUrl,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "es-MX")),
    timeZone,
    today,
    now: new Date(),
  });
  const pet = typeof query.mascota === "string" && data.animals.some((animal) => animal.id === query.mascota) ? query.mascota : "all";

  return (
    <AgendaView
      data={data}
      initialView={query.vista === "proximos" ? "upcoming" : "today"}
      initialPet={pet}
      aside={
        <ActiveTreatmentsCard
          treatments={treatments}
          today={today}
          names={new Map(animals.map((animal) => [animal.id, animal.name]))}
        />
      }
    />
  );
}
