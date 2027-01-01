import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { fieldNote } from "@/features/forms/FormShell";
import { FormLoading } from "@/features/forms/FormLoading";
import { correctHealth } from "@/features/health/actions";
import { isHealthKind, valuesFromRecord } from "@/features/health/form-state";
import { windowTitle } from "@/features/health/format";
import { HealthForm } from "@/features/health/HealthForm";
import { AppShell } from "@/features/shell/AppShell";
import { VetNames } from "@/features/vets/VetField";
import { vaccineAid } from "@/features/health/vaccine-aid";
import { PetPage } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getCareState } from "@/server/care";
import { getHealthRecord, listHealthRecords } from "@/server/health";
import { listMyVeterinarians } from "@/server/veterinarians";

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
      <Suspense fallback={<FormLoading />}>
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
  const [animal, found, records, timeZone, care] = await Promise.all([
    getMyAnimal(id),
    getHealthRecord(id, registro),
    listHealthRecords(id),
    getMyTimeZone(user.id),
    getMyTimeZone(user.id).then((zone) => getCareState(id, zone)),
  ]);
  // Solo el tutor vigente corrige, y nunca un registro anulado.
  if (!animal || !animal.canEdit || !found || found.record.status !== "active")
    notFound();
  const { record } = found;
  const { kind } = record;
  if (!isHealthKind(kind)) notFound();

  const back = `/mis-mascotas/${animal.id}/registros/${record.id}`;
  return (
    <VetNames vets={await listMyVeterinarians()}>
      <PetPage
        petId={animal.id}
        art={kind === "note" ? "diary" : kind}
        kicker={t.detail.correct}
        title={record.kind === "note" ? t.detail.kinds.note : windowTitle(record)}
        back={{ href: back, label: t.detail.backToRecord }}
      >
        <HealthForm
          kind={kind}
          action={correctHealth.bind(null, animal.id, record.id, kind)}
          today={toIsoDate(todayIn(timeZone))}
          aid={kind === "vaccine" || kind === "parasite" ? vaccineAid(animal, records, care) : undefined}
          recordId={record.id}
          initialValues={valuesFromRecord(record)}
          submitLabel={t.saveCorrection}
        >
          <p className={fieldNote}>{t.correctionKept}</p>
        </HealthForm>
      </PetPage>
    </VetNames>
  );
}
