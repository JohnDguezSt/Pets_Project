import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { Icon } from "@/design-system/icons";
import { Alert, Block, Facts } from "@/design-system/patterns";
import { DetailLoading, DetailPage, detailKicker, detailNote, detailPair, detailText, detailTitle } from "@/features/animals/DetailPage";
import { conditionLabel } from "@/features/conditions/format";
import { conditionsHref } from "@/features/conditions/ConditionsRow";
import { reasonText } from "@/features/consults/consult-view";
import { AddInstructions, ConsultActions, type ConsultLink, ConsultLinks, ConsultNext } from "@/features/consults/ConsultParts";
import styles from "@/features/consults/Consults.module.css";
import { documentView } from "@/features/documents/views";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { themOf } from "@/features/farewell/them";
import { formatRecordDate, formatWeight } from "@/features/health/format";
import { recordHref } from "@/features/health/HealthParts";
import { recordRows, recordViews } from "@/features/health/record-view";
import { AppShell } from "@/features/shell/AppShell";
import { formatDayLong, formatTime, lastCivilDay } from "@/features/treatments/format";
import { VetNames } from "@/features/vets/VetField";
import { visitHref } from "@/features/visits/visit-view";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyPartyId, getMyTimeZone } from "@/server/animals";
import { listMyAppointments } from "@/server/appointments";
import { requireUser } from "@/server/auth";
import { listConditions } from "@/server/conditions";
import { listDocuments } from "@/server/documents";
import { getHealthRecord, listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().consults;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Una consulta que ya pasó: qué indicó, qué respondió y lo que salió de ella (maqueta aprobada el 26 dic 2026). */
export default function ConsultPage(props: PageProps<"/mis-mascotas/[id]/consultas/[consulta]">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Detail {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Detail({ params, searchParams }: PageProps<"/mis-mascotas/[id]/consultas/[consulta]">) {
  const { id, consulta } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/consultas/${consulta}`);
  const [animal, found, records, treatments, documents, conditions, appointments, vets, timeZone, partyId, query] = await Promise.all([
    getMyAnimal(id),
    getHealthRecord(id, consulta),
    listHealthRecords(id),
    listTreatments(id),
    listDocuments(id),
    listConditions(id),
    listMyAppointments(),
    listMyVeterinarians(),
    getMyTimeZone(user.id),
    getMyPartyId(user.id),
    searchParams,
  ]);
  if (!animal || !found?.record.visit) notFound();

  const { record, versions } = found;
  const visit = found.record.visit;
  const today = toIsoDate(todayIn(timeZone));
  const view = recordViews([record], { partyId, timeZone, documentsOf: () => [] })[0]!;
  const editable = animal.canEdit && record.status === "active";

  const own = records.filter((item) => item.visitId === record.id && item.status === "active");
  const weight = own.find((item) => item.weight)?.weight ?? null;
  const day = (iso: string) => formatRecordDate(iso, "day", "short");
  const links: ConsultLink[] = [
    ...(weight ? [{ href: `/mis-mascotas/${animal.id}/peso`, icon: "weight" as const, title: formatWeight(weight), text: t.links.weight }] : []),
    ...treatments
      .filter((item) => item.visitId === record.id)
      .map((item) => ({
        href: `/mis-mascotas/${animal.id}/tratamientos/${item.id}`,
        icon: "pill" as const,
        title: item.medication,
        text: t.links.treatment(day(lastCivilDay(item)), item.status === "active"),
      })),
    ...own.flatMap((item) =>
      item.vaccine ? [{ href: recordHref(item), icon: "syringe" as const, title: item.vaccine.name, text: getMessages().health.detail.kinds.vaccine }] : [],
    ),
    ...conditions
      .filter((item) => item.visitId === record.id)
      .map((item) => ({
        href: conditionsHref(animal.id),
        icon: "firstAid" as const,
        title: conditionLabel(item),
        text: item.suspected ? t.links.suspected : t.links.condition,
      })),
    ...appointments
      .filter((item) => item.fromVisitId === record.id)
      .map((item) => ({
        href: visitHref(item),
        icon: "calendarCheck" as const,
        title: getMessages().visits.summary.next,
        text: [formatDayLong(item.date), item.time && formatTime(item.time)].filter(Boolean).join(", "),
      })),
  ];
  const correctable = {
    animalId: animal.id,
    consultId: record.id,
    petName: animal.name,
    vets,
    values: { vet: visit.attendedBy, instructions: visit.instructions, weight, questions: visit.questions },
  };

  return (
    <>
      <DetailPage
        back={{ href: `/mis-mascotas/${animal.id}?vista=salud`, label: getMessages().health.detail.backToHistory }}
        pet={animal}
        message={
          view.voided ? (
            <Alert tone="warning" title={t.voidedTitle} announce="polite">
              {view.voided}
            </Alert>
          ) : null
        }
        panel={
          <>
            <p className={detailKicker}>{t.title}</p>
            <h1 className={detailTitle}>{formatRecordDate(record.occurredOn, record.precision)}</h1>
            <p className={detailText}>{[reasonText(visit.reason), visit.detail].filter(Boolean).join(". ")}</p>
            {visit.attendedBy ? (
              <p className={detailNote}>
                <Icon name="stethoscope" />
                <span>
                  {t.attendedBy}
                  <br />
                  <b>{visit.attendedBy}</b>
                </span>
              </p>
            ) : null}
            <p className={detailNote}>
              <Icon name="user" />
              <span>
                {view.origin}. {t.notOfficial}
              </span>
            </p>
            {editable ? <ConsultActions {...correctable} /> : null}
          </>
        }
      >
        <Block tone="tint" title={t.instructions} id="consult-instructions">
          {visit.instructions ? (
            <p className={styles.instructions}>{visit.instructions}</p>
          ) : (
            <>
              <p className={styles.muted}>{t.noInstructions}</p>
              {editable ? <AddInstructions {...correctable} /> : null}
            </>
          )}
          {versions.length > 0 ? (
            <details className={styles.versions}>
              <summary>{getMessages().health.detail.seeVersions(versions.length)}</summary>
              {versions.map((version) => (
                <div key={version.version} className={styles.version}>
                  <h3 className={detailKicker}>
                    {getMessages().health.detail.versionTitle(version.version, day(toIsoDate(todayIn(timeZone, new Date(version.replacedAt)))))}
                  </h3>
                  <Facts rows={recordRows({ ...version, kind: "visit" })} />
                </div>
              ))}
            </details>
          ) : null}
        </Block>
        <div className={detailPair}>
          <Block title={t.questions} id="consult-questions">
            {visit.questions.length > 0 ? (
              <dl className={styles.pairs}>
                {visit.questions.map(({ question, answer }, index) => (
                  <div key={index}>
                    <dt>{question}</dt>
                    <dd>{answer || t.noAnswer}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className={styles.muted}>{t.noQuestions}</p>
            )}
          </Block>
          <ConsultLinks
            animalId={animal.id}
            petName={animal.name}
            links={links}
            documents={documents.filter((item) => item.recordId === record.id).map((item) => documentView(item, today, { records: [], treatments: [] }))}
            canEdit={animal.canKeep}
          />
        </div>
        {editable ? (
          <VetNames vets={vets}>
            <ConsultNext
              pet={{
                id: animal.id,
                name: animal.name,
                photoUrl: animal.photoUrl,
                speciesSlug: animal.speciesSlug,
                them: themOf(animal),
                vet: visit.attendedBy,
                visitId: record.id,
              }}
              consultId={record.id}
              documents={animal.canKeep}
            />
          </VetNames>
        ) : null}
      </DetailPage>
      <ArrivalToast
        message={
          { guardada: t.saved, vacuna: getMessages().health.saved.vaccine, tratamiento: t.treatmentSaved }[String(query.aviso)] ??
          (query.documento ? getMessages().documents.saved : null)
        }
        value={query.aviso}
      />
    </>
  );
}
