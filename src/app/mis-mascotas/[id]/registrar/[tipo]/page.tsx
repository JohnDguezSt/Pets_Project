import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { fieldNote } from "@/features/forms/FormShell";
import { FormLoading } from "@/features/forms/FormLoading";
import { consultHref } from "@/features/consults/consult-view";
import { recordHealth } from "@/features/health/actions";
import { type HealthFormValues, kindBySlug, valuesFromRecord } from "@/features/health/form-state";
import { HealthForm } from "@/features/health/HealthForm";
import { AppShell } from "@/features/shell/AppShell";
import { VetNames } from "@/features/vets/VetField";
import { pastWeights } from "@/features/health/summary";
import { vaccineAid } from "@/features/health/vaccine-aid";
import { PetPage } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getCareState } from "@/server/care";
import { activeConsult, listHealthRecords } from "@/server/health";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.register,
  robots: { index: false },
};

/** Registrar vacuna, desparasitación, peso o nota (M-10 y selector M-09). */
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
  const [{ id, tipo }, { nombre, consulta }] = await Promise.all([params, searchParams]);
  const kind = Object.hasOwn(kindBySlug, tipo)
    ? kindBySlug[tipo as keyof typeof kindBySlug]
    : null;
  if (!kind) notFound();

  const user = await requireUser(`/mis-mascotas/${id}/registrar/${tipo}`);
  const [animal, records, timeZone, care] = await Promise.all([
    getMyAnimal(id),
    kind === "note" ? [] : listHealthRecords(id),
    getMyTimeZone(user.id),
    kind === "parasite" ? getMyTimeZone(user.id).then((zone) => getCareState(id, zone)) : null,
  ]);
  // Sin vínculo de tutor no se ofrece registrar; la base lo impediría de todos modos.
  if (!animal || !animal.canEdit) notFound();

  const consult = await activeConsult(animal.id, consulta);
  const back = consult ? consultHref(consult) : `/mis-mascotas/${animal.id}`;
  // Desde un recordatorio ya se sabe cuál vacuna es; desde una consulta, cuándo y quién la puso.
  const initial: HealthFormValues = {
    ...(kind === "vaccine" && typeof nombre === "string" ? { vaccineName: nombre.slice(0, 120) } : {}),
    ...(consult ? { ...valuesFromRecord(consult), administeredBy: consult.visit?.attendedBy ?? undefined } : {}),
  };
  return (
    <VetNames vets={await listMyVeterinarians()}>
      <PetPage petId={animal.id} art={kind === "note" ? "diary" : kind} title={t.windowTitles[kind](animal.name)} back={{ href: back, label: consult ? getMessages().consults.see : t.backToProfile }}>
        <HealthForm
          key={consult?.id}
          kind={kind}
          action={recordHealth.bind(null, animal.id, kind)}
          today={toIsoDate(todayIn(timeZone))}
          aid={kind === "vaccine" || kind === "parasite" ? vaccineAid(animal, records, care) : undefined}
          initialValues={initial}
          pastWeights={pastWeights(records)}
        >
          {consult ? <input type="hidden" name="visit_id" value={consult.id} /> : null}
          {kind === "parasite" ? null : <p className={fieldNote}>{t.disclaimer}</p>}
        </HealthForm>
      </PetPage>
    </VetNames>
  );
}
