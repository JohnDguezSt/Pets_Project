import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { daysBetween, todayIn, toIsoDate } from "@/domain/animals/age";
import { BigNumber, DetailLoading, DetailPage, detailKicker, detailNote, detailPair, detailText, detailTitle } from "@/features/animals/DetailPage";
import { consultHref } from "@/features/consults/consult-view";
import { documentView } from "@/features/documents/views";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { FormLink } from "@/features/forms/FormShell";
import { formatRecordDate } from "@/features/health/format";
import { AppShell } from "@/features/shell/AppShell";
import { formatDayLong, formatTime } from "@/features/treatments/format";
import { vetPets } from "@/features/vets/vet-view";
import { MAX_NOTES, vetOf } from "@/features/visits/visit-view";
import { VisitActions, VisitBring, VisitNotes, VisitPlace, VisitQuestions } from "@/features/visits/VisitParts";
import styles from "@/features/visits/Visits.module.css";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { getAppointment } from "@/server/appointments";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().visits;
const RECENT_NOTES = 5;

export const metadata: Metadata = { title: t.page.title, robots: { index: false } };

/** Una cita con el veterinario: cuándo es en el panel; qué preguntar, dónde y qué llevar (maqueta aprobada el 26 dic 2026). */
export default function VisitPage(props: PageProps<"/mis-mascotas/[id]/citas/[cita]">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Detail {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Detail({ params, searchParams }: PageProps<"/mis-mascotas/[id]/citas/[cita]">) {
  const { id, cita } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/citas/${cita}`);
  const [animal, visit, timeZone, vets, animals, documents, records, query] = await Promise.all([
    getMyAnimal(id),
    getAppointment(id, cita),
    getMyTimeZone(user.id),
    listMyVeterinarians(),
    listMyAnimals(),
    listDocuments(id),
    listHealthRecords(id),
    searchParams,
  ]);
  if (!animal || !visit) notFound();

  const today = toIsoDate(todayIn(timeZone));
  const pending = visit.status === "scheduled" && animal.canEdit;
  // «viernes 29 de diciembre»: el número va aparte, enorme.
  const [weekday, day, , month] = formatDayLong(visit.date).split(" ");
  const prescription = documents.find((item) => item.kind === "prescription");
  // Las que ya eligió, aunque sean de hace tiempo, y las más recientes.
  const written = records.filter((item) => item.kind === "note" && item.status === "active" && item.note);
  const notes = written
    .filter((item, index) => index < RECENT_NOTES || visit.noteIds.includes(item.id))
    .slice(0, MAX_NOTES)
    .map((item) => ({ id: item.id, date: formatRecordDate(item.occurredOn, item.precision, "short"), text: item.note! }));
  const shared = { visit, petName: animal.name, today, vets };

  return (
    <>
      <DetailPage
        back={{ href: `/mis-mascotas/${animal.id}`, label: t.page.back }}
        pet={animal}
        panel={
          <>
            <div className={styles.date}>
              <p className={detailKicker}>{visit.status === "scheduled" ? t.page.when(daysBetween(today, visit.date)) : t.page.closed[visit.status]}</p>
              <BigNumber value={day!}>
                {weekday}
                <br />
                {month}
                {visit.date.slice(0, 4) === today.slice(0, 4) ? null : ` ${visit.date.slice(0, 4)}`}
                <br />
                {visit.time ? t.page.at(formatTime(visit.time)) : t.page.noTime}
              </BigNumber>
              <h1 className={detailTitle}>{visit.reason === "other" ? t.otherReason : t.reasons[visit.reason]}</h1>
              {visit.detail ? <p className={detailText}>{visit.detail}</p> : null}
            </div>
            {visit.time && visit.timeZone !== timeZone ? <p className={detailNote}>{t.page.timeZone(visit.timeZone)}</p> : null}
            {pending ? <VisitActions {...shared} /> : null}
            {visit.visitId ? (
              <FormLink look="solid" href={consultHref({ animalId: animal.id, id: visit.visitId })}>
                {getMessages().consults.see}
              </FormLink>
            ) : null}
          </>
        }
      >
        <VisitQuestions key={visit.id} visit={visit} />
        <div className={detailPair}>
          <VisitPlace {...shared} vet={vetOf(visit, vets)} pets={vetPets(animals)} />
          {pending && visit.date >= today ? (
            <VisitBring
              animalId={animal.id}
              visitId={visit.id}
              petName={animal.name}
              cardSheets={documents.find((item) => item.kind === "vaccination_card")?.sheets.length ?? 0}
              prescription={prescription ? documentView(prescription, today, { records: [], treatments: [] }) : null}
              canEdit={animal.canKeep}
            />
          ) : null}
        </div>
        {pending && visit.date >= today ? <VisitNotes visit={visit} petName={animal.name} today={today} notes={notes} /> : null}
      </DetailPage>
      <ArrivalToast message={{ agendada: t.scheduled, nota: getMessages().health.saved.note }[String(query.aviso)]} value={query.aviso} />
    </>
  );
}
