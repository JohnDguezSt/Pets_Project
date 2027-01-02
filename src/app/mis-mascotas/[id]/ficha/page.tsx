import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { DetailLoading } from "@/features/animals/DetailPage";
import { DIARY_PERIODS, reportData } from "@/features/report/data";
import { ReportMaker } from "@/features/report/ReportMaker";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyDisplayName, getMyTimeZone } from "@/server/animals";
import { listMyAppointments } from "@/server/appointments";
import { requireUser } from "@/server/auth";
import { listConditions } from "@/server/conditions";
import { listDiary } from "@/server/diary";
import { listFeeding } from "@/server/feeding";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().report;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Lo más reciente de su diario que cabe en la ficha. */
const DIARY_ROWS = 200;

/** Ficha para el veterinario: un PDF con lo importante, hecho en el dispositivo (maqueta aprobada el 26 dic 2026). */
export default function ReportScreen(props: PageProps<"/mis-mascotas/[id]/ficha">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Maker {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Maker({ params, searchParams }: PageProps<"/mis-mascotas/[id]/ficha">) {
  const [{ id }, { cita }] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/mis-mascotas/${id}/ficha`);
  const [animal, timeZone, myName, records, treatments, documents, conditions, appointments, vets, diary, foods] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    getMyDisplayName(user.id),
    listHealthRecords(id),
    listTreatments(id),
    listDocuments(id),
    listConditions(id),
    listMyAppointments(),
    listMyVeterinarians(),
    listDiary(id, { limit: DIARY_ROWS, days: DIARY_PERIODS.at(-1)! }),
    listFeeding(id),
  ]);
  // De quien fue adoptada también: se conserva y se puede compartir.
  if (!animal || !(animal.canEdit || (animal.isTutor && animal.status === "archived"))) notFound();

  const today = todayIn(timeZone);
  // La cita desde la que se abrió; si no, la próxima.
  const upcoming = appointments.filter((item) => item.animalId === animal.id && item.date >= toIsoDate(today));
  return (
    <ReportMaker
      data={reportData({
        animal,
        conditions,
        records,
        treatments,
        documented: new Set(documents.flatMap((item) => item.recordId ?? [])),
        diary,
        feeding: foods.find((food) => !food.endedOn) ?? null,
        timeZone,
        visit: upcoming.find((item) => item.id === cita) ?? upcoming[0] ?? null,
        vet: vets.find((item) => item.animalIds.includes(animal.id)) ?? null,
        today,
      })}
      myName={myName}
      pet={{ id: animal.id, name: animal.name, photoUrl: animal.photoUrl }}
    />
  );
}
