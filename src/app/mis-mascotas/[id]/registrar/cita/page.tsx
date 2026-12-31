import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { visitQuestions } from "@/features/care/visit-questions";
import { consultHref } from "@/features/consults/consult-view";
import { FormLoading } from "@/features/forms/FormLoading";
import { fieldNote } from "@/features/forms/FormShell";
import { AppShell } from "@/features/shell/AppShell";
import { MAX_LINE } from "@/features/visits/visit-view";
import { VisitForm } from "@/features/visits/VisitForm";
import { PetPage } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { activeConsult } from "@/server/health";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().visits;

export const metadata: Metadata = { title: t.form.submit, robots: { index: false } };

/** Agendar una cita: a donde llegan Inicio y el aviso de una vacuna cuyo refuerzo ya pasó. En el perfil va en la ventana «Registrar». */
export default function SchedulePage(props: PageProps<"/mis-mascotas/[id]/registrar/cita">) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading />}>
        <Schedule {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Schedule({ params, searchParams }: PageProps<"/mis-mascotas/[id]/registrar/cita">) {
  const [{ id }, { motivo, detalle, consulta, preguntas }] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/mis-mascotas/${id}/registrar/cita`);
  const [animal, timeZone, vets] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id), listMyVeterinarians()]);
  // Sin vínculo de tutor no se ofrece agendar; la base lo impediría de todos modos.
  if (!animal || !animal.canEdit) notFound();

  const [consult, care] = await Promise.all([activeConsult(animal.id, consulta), visitQuestions(animal, timeZone, preguntas === "todas")]);
  const back = consult ? consultHref(consult) : `/mis-mascotas/${animal.id}`;
  return (
    <PetPage petId={animal.id} art="visit" title={getMessages().health.windowTitles.visit(animal.name)} back={{ href: back, label: consult ? getMessages().consults.see : t.page.back }}>
      <VisitForm
        // Otro motivo es otra cita: Next conserva esta pantalla entre visitas.
        key={`${String(motivo)}:${String(detalle)}:${String(preguntas)}:${consult?.id}`}
        animalId={animal.id}
        today={toIsoDate(todayIn(timeZone))}
        vets={vets}
        initial={{
          reason: motivo === "vacunas" || (preguntas === "todas" && care.vaccinesOnly) ? "vaccines" : consult ? "follow_up" : undefined,
          consult: consult ? { id: consult.id, vet: consult.visit?.attendedBy ?? null } : undefined,
          detail: typeof detalle === "string" ? detalle.slice(0, MAX_LINE) : undefined,
          questions: care.questions,
        }}
      >
        <p className={fieldNote}>{t.form.note}</p>
      </VisitForm>
    </PetPage>
  );
}
