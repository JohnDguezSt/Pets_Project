import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { PageFormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { createTreatment } from "@/features/treatments/actions";
import { lastCivilDay } from "@/features/treatments/format";
import type { TreatmentFormValues } from "@/features/treatments/schemas";
import { TreatmentWizard } from "@/features/treatments/TreatmentWizard";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { activeConsult } from "@/server/health";
import { getTreatment, listTreatments, type Treatment } from "@/server/treatments";


export const metadata: Metadata = {
  title: getMessages().health.kinds.treatment.label,
  robots: { index: false },
};

/** Registrar un tratamiento por pasos; con ?desde=<id>, «Cambiar horario» de uno activo. */
export default function RegisterTreatmentPage(props: PageProps<"/mis-mascotas/[id]/registrar/tratamiento">) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<PageFormLoading />}>
        <Register {...props} />
      </Suspense>
    </AppShell>
  );
}

/** Datos del tratamiento anterior para «Cambiar horario»: empieza hoy, mismo resto. */
function prefill(treatment: Treatment, today: string): TreatmentFormValues {
  return {
    medication: treatment.medication,
    instructions: treatment.instructions ?? undefined,
    prescribedBy: treatment.prescribedBy ?? undefined,
    doseAmount: String(treatment.doseAmount),
    doseUnit: treatment.doseUnit,
    doseUnitOther: treatment.doseUnitOther ?? undefined,
    route: treatment.route ?? undefined,
    schedule: treatment.schedule,
    intervalHours: treatment.intervalHours ? String(treatment.intervalHours) : undefined,
    firstTime: treatment.times[0],
    times: treatment.times,
    weekdays: treatment.weekdays?.map(String),
    startsOn: today,
    untilMode: "date",
    endsOn: lastCivilDay(treatment) > today ? lastCivilDay(treatment) : today,
  };
}

async function Register({ params, searchParams }: PageProps<"/mis-mascotas/[id]/registrar/tratamiento">) {
  const { id } = await params;
  const { desde, consulta } = await searchParams;
  const user = await requireUser(`/mis-mascotas/${id}/registrar/tratamiento`);
  const [animal, timeZone, treatments] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id), listTreatments(id)]);
  if (!animal || !animal.canEdit) notFound();
  const today = toIsoDate(todayIn(timeZone));

  const from = typeof desde === "string" ? await getTreatment(animal.id, desde) : null;
  const replaces = from?.treatment.status === "active" ? from.treatment : null;
  const consult = await activeConsult(animal.id, consulta);
  const active = treatments
    .filter((item) => item.status === "active" && item.id !== replaces?.id)
    .map((item) => ({ id: item.id, medication: item.medication }));

  return (
    <TreatmentWizard
      key={replaces?.id ?? consult?.id ?? "new"}
      action={createTreatment.bind(null, animal.id, replaces?.id ?? null, consult?.id ?? null)}
      animal={{ id: animal.id, name: animal.name, photoUrl: animal.photoUrl }}
      today={today}
      active={active}
      initialValues={replaces ? prefill(replaces, today) : consult ? { prescribedBy: consult.visit?.attendedBy ?? undefined } : undefined}
      replacesName={replaces?.medication}
    />
  );
}
