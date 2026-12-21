import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { FormLoading } from "@/features/forms/FormLoading";
import { correctHealth } from "@/features/health/actions";
import { valuesFromRecord } from "@/features/health/form-state";
import { HealthForm } from "@/features/health/HealthForm";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getHealthRecord } from "@/server/health";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.detail.correct,
  robots: { index: false },
};

/** Corregir un registro: el mismo formulario, con lo guardado. La base conserva la versión anterior. */
export default function CorrectHealthPage(
  props: PageProps<"/mis-mascotas/[id]/registros/[registro]/corregir">,
) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading card />}>
        <Correct {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Correct({
  params,
}: PageProps<"/mis-mascotas/[id]/registros/[registro]/corregir">) {
  const { id, registro } = await params;
  const user = await requireUser(
    `/mis-mascotas/${id}/registros/${registro}/corregir`,
  );
  const [animal, found, timeZone] = await Promise.all([
    getMyAnimal(id),
    getHealthRecord(id, registro),
    getMyTimeZone(user.id),
  ]);
  // Solo el tutor vigente corrige, y nunca un registro anulado.
  if (!animal || !animal.canEdit || !found || found.record.status !== "active")
    notFound();
  const { record } = found;

  return (
    <HealthForm
      kind={record.kind}
      action={correctHealth.bind(null, animal.id, record.id, record.kind)}
      today={toIsoDate(todayIn(timeZone))}
      suggestions={
        t.vaccineSuggestions[animal.careGroup] ?? t.vaccineSuggestions.otros
      }
      initialValues={valuesFromRecord(record)}
      submitLabel={t.saveCorrection}
      header={
        <ScreenBar
          back={{
            href: `/mis-mascotas/${animal.id}/registros/${record.id}`,
            label: t.detail.backToRecord,
          }}
        >
          {t.correctTitle[record.kind]}
        </ScreenBar>
      }
    />
  );
}
