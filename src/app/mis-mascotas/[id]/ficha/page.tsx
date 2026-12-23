import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn } from "@/domain/animals/age";
import { appear } from "@/design-system/patterns";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { FormLoading } from "@/features/forms/FormLoading";
import { reportData } from "@/features/report/data";
import styles from "@/features/report/Report.module.css";
import { ReportMaker } from "@/features/report/ReportMaker";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyDisplayName, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";

const t = getMessages().report;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Ficha para el veterinario: un PDF con lo importante, hecho en el dispositivo (maqueta del hito 4). */
export default function ReportScreen(props: PageProps<"/mis-mascotas/[id]/ficha">) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading />}>
        <Maker {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Maker({ params }: PageProps<"/mis-mascotas/[id]/ficha">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/ficha`);
  const [animal, timeZone, myName, records, treatments, documents] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    getMyDisplayName(user.id),
    listHealthRecords(id),
    listTreatments(id),
    listDocuments(id),
  ]);
  if (!animal || !animal.canEdit) notFound();

  return (
    <div className={`${styles.screen} ${appear}`}>
      <ScreenBar back={{ href: `/mis-mascotas/${animal.id}?vista=documentos`, label: getMessages().documents.form.back }}>
        {t.title}
      </ScreenBar>
      <ReportMaker
        data={reportData({
          animal,
          records,
          treatments,
          documented: new Set(documents.flatMap((item) => item.recordId ?? [])),
          today: todayIn(timeZone),
        })}
        myName={myName}
        editHref={`/mis-mascotas/${animal.id}/editar`}
      />
    </div>
  );
}
