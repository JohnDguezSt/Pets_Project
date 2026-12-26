import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { WindowPage } from "@/features/documents/Sheet";
import { FormLoading } from "@/features/forms/FormLoading";
import { recordHealth } from "@/features/health/actions";
import { kindBySlug } from "@/features/health/form-state";
import { HealthForm } from "@/features/health/HealthForm";
import { kindIcons } from "@/features/health/kind-icons";
import { AppShell } from "@/features/shell/AppShell";
import { VetNames } from "@/features/vets/VetField";
import { vaccineAid } from "@/features/health/vaccine-aid";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listHealthRecords } from "@/server/health";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.register,
  robots: { index: false },
};

/** Registrar vacuna, peso o nota (M-10 y selector M-09). */
export default function RegisterHealthPage(
  props: PageProps<"/mis-mascotas/[id]/registrar/[tipo]">,
) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading />}>
        <Register {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Register({
  params,
  searchParams,
}: PageProps<"/mis-mascotas/[id]/registrar/[tipo]">) {
  const [{ id, tipo }, { nombre }] = await Promise.all([params, searchParams]);
  const kind = Object.hasOwn(kindBySlug, tipo)
    ? kindBySlug[tipo as keyof typeof kindBySlug]
    : null;
  if (!kind) notFound();

  const user = await requireUser(`/mis-mascotas/${id}/registrar/${tipo}`);
  const [animal, records, timeZone] = await Promise.all([
    getMyAnimal(id),
    kind === "vaccine" ? listHealthRecords(id) : [],
    getMyTimeZone(user.id),
  ]);
  // Sin vínculo de tutor no se ofrece registrar; la base lo impediría de todos modos.
  if (!animal || !animal.canEdit) notFound();

  const back = `/mis-mascotas/${animal.id}`;
  return (
    <VetNames vets={await listMyVeterinarians()}>
      <WindowPage kicker={t.titles[kind]} title={animal.name} icon={kindIcons[kind]} back={{ href: back, label: t.backToProfile }}>
        <HealthForm
          kind={kind}
          action={recordHealth.bind(null, animal.id, kind)}
          today={toIsoDate(todayIn(timeZone))}
          aid={kind === "vaccine" ? vaccineAid(animal, records) : undefined}
          // Desde un recordatorio ya se sabe cuál vacuna es.
          initialValues={kind === "vaccine" && typeof nombre === "string" ? { vaccineName: nombre.slice(0, 120) } : undefined}
          cancel={back}
        >
          <p>{t.disclaimer}</p>
        </HealthForm>
      </WindowPage>
    </VetNames>
  );
}
