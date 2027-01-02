import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { hasCare } from "@/domain/care/suggest";
import { DetailLoading } from "@/features/animals/DetailPage";
import { carePet } from "@/features/care/care-pet";
import { CareBoard } from "@/features/care/CareBoard";
import { diaryPet } from "@/features/diary/diary-pet";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { upcomingVisit } from "@/features/visits/visit-view";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listMyAppointments } from "@/server/appointments";
import { getCareState } from "@/server/care";
import { listConditions } from "@/server/conditions";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";

export const metadata: Metadata = { title: getMessages().care.pageTitle, robots: { index: false } };

/** Vacunas y revisiones para preguntar al veterinario, según la especie, la edad, la raza, sus antecedentes y cómo vive. */
export default function CarePage(props: PageProps<"/mis-mascotas/[id]/preguntar">) {
  return (
    <AppShell
      current="pets"
      tabBar
      backdrop={
        <>
          <HomeSky place="health" />
          <SkyClock />
        </>
      }
    >
      <Suspense fallback={<DetailLoading />}>
        <Care {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Care({ params }: PageProps<"/mis-mascotas/[id]/preguntar">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/preguntar`);
  const [animal, timeZone] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id)]);
  if (!animal?.canEdit) notFound();
  const [records, treatments, state, conditions, visits] = await Promise.all([listHealthRecords(id), listTreatments(id), getCareState(id, timeZone), listConditions(id), listMyAppointments()]);
  if (!state) throw new Error("No se pudieron leer las sugerencias");
  const pet = carePet(animal, records, conditions);
  if (!hasCare(pet)) notFound();
  const today = toIsoDate(todayIn(timeZone));
  return (
    <CareBoard
      animal={{
        id: animal.id,
        name: animal.name,
        female: animal.sex === "female",
        sterilized: animal.sterilized === "yes",
      }}
      looks={diaryPet(animal)}
      pet={pet}
      state={state}
      treatments={treatments.filter((item) => item.status === "active").map((item) => item.medication)}
      visit={upcomingVisit(visits, animal.id, today)}
      today={today}
    />
  );
}
