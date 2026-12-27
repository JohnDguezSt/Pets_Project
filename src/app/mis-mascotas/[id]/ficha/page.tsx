import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn } from "@/domain/animals/age";
import { DetailLoading } from "@/features/animals/DetailPage";
import { reportData } from "@/features/report/data";
import { ReportMaker } from "@/features/report/ReportMaker";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyDisplayName, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listConditions } from "@/server/conditions";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";

const t = getMessages().report;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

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

async function Maker({ params }: PageProps<"/mis-mascotas/[id]/ficha">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/ficha`);
  const [animal, timeZone, myName, records, treatments, documents, conditions] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    getMyDisplayName(user.id),
    listHealthRecords(id),
    listTreatments(id),
    listDocuments(id),
    listConditions(id),
  ]);
  if (!animal || !animal.canEdit) notFound();

  return (
    <ReportMaker
      data={reportData({
        animal,
        conditions,
        records,
        treatments,
        documented: new Set(documents.flatMap((item) => item.recordId ?? [])),
        today: todayIn(timeZone),
      })}
      myName={myName}
      pet={{ id: animal.id, name: animal.name, photoUrl: animal.photoUrl }}
    />
  );
}
