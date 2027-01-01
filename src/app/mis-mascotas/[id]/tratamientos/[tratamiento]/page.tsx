import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Block, Facts } from "@/design-system/patterns";
import { daysBetween, todayIn, toIsoDate } from "@/domain/animals/age";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { toDoseView } from "@/features/agenda/model";
import { BigNumber, DetailLoading, DetailPage, detailKicker, detailPair, detailText, detailTitle } from "@/features/animals/DetailPage";
import { LinkedDocuments } from "@/features/documents/LinkedDocuments";
import { documentView } from "@/features/documents/views";
import { FormLink } from "@/features/forms/FormShell";
import { AppShell } from "@/features/shell/AppShell";
import { finishTreatment } from "@/features/treatments/actions";
import { DoseBar, DoseBoard, GiveNext } from "@/features/treatments/DoseBoard";
import {
  formatDateShort,
  formatDayShort,
  formatDose,
  formatEvery,
  formatFrequency,
  formatRange,
  lastCivilDay,
  localParts,
  plannedDoses,
} from "@/features/treatments/format";
import { CalendarButton, FinishButton } from "@/features/treatments/TreatmentActions";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { getTreatment } from "@/server/treatments";
import styles from "./page.module.css";

const t = getMessages().treatments;

export const metadata: Metadata = {
  title: getMessages().health.kinds.treatment.label,
  robots: { index: false },
};

/** Un tratamiento: su avance en el panel, las tomas por día, la indicación y sus documentos. */
export default function TreatmentPage(props: PageProps<"/mis-mascotas/[id]/tratamientos/[tratamiento]">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Detail {...props} />
      </Suspense>
    </AppShell>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

async function Detail({ params, searchParams }: PageProps<"/mis-mascotas/[id]/tratamientos/[tratamiento]">) {
  const { id, tratamiento } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/tratamientos/${tratamiento}`);
  const [animal, found, myTimeZone, documents, query] = await Promise.all([
    getMyAnimal(id),
    getTreatment(id, tratamiento),
    getMyTimeZone(user.id),
    listDocuments(id),
    searchParams,
  ]);
  if (!animal || !found) notFound();
  const { treatment, doses } = found;

  // Las horas se muestran en la zona del tratamiento (la de quien lo creó).
  const zone = treatment.timeZone;
  const today = toIsoDate(todayIn(zone));
  const active = treatment.status === "active";
  const notice = { activado: t.notices.activated, terminado: t.notices.finished, documento: getMessages().documents.saved }[String(query.aviso)];
  const attached = documents
    .filter((item) => item.treatmentId === treatment.id)
    .map((item) => documentView(item, today, { records: [], treatments: [treatment] }));
  const start = treatment.startsAtLocal.slice(0, 10);
  const end = lastCivilDay(treatment);
  const clock = new Date();
  const now = clock.toISOString();
  const remaining = doses.filter((dose) => dose.status === "pending" && !dose.extra && dose.scheduledAt > now).length;
  const total = plannedDoses(treatment);

  const canAct = active && animal.canEdit;
  const views = doses.map((dose) =>
    toDoseView(
      {
        ...dose,
        treatmentId: treatment.id,
        animalId: animal.id,
        medication: treatment.medication,
        doseAmount: treatment.doseAmount,
        doseUnit: treatment.doseUnit,
        doseUnitOther: treatment.doseUnitOther,
        timeZone: zone,
        treatmentActive: active,
      },
      { timeZone: zone, now: clock, isTutor: animal.canEdit },
    ),
  );
  const facts: { label: string; value: string | null }[] = [
    { label: t.detail.board.dose, value: formatDose(treatment.doseAmount, treatment.doseUnit, treatment.doseUnitOther) },
    { label: t.route, value: treatment.route ? t.routes[treatment.route] : null },
    { label: t.detail.board.schedule, value: capital(formatFrequency(treatment)) },
    { label: t.detail.period, value: capital(formatRange(start, end)) },
    { label: t.detail.board.prescribedBy, value: treatment.prescribedBy },
    { label: t.detail.board.note, value: treatment.instructions },
  ];
  const day = daysBetween(start, today) + 1;
  const length = daysBetween(start, end) + 1;
  const status = !active
    ? t.detail.statusFinished(formatDateShort(treatment.finishedAt ? localParts(treatment.finishedAt, zone).date : end))
    : day < 1
      ? t.detail.statusFuture(formatDayShort(start))
      : day > length
        ? t.detail.statusPast(formatDayShort(end))
        : t.detail.statusActive(day, length);

  return (
    <DetailPage
      back={{ href: `/mis-mascotas/${animal.id}?vista=salud`, label: t.detail.back }}
      pet={animal}
      panel={
        <>
          <div>
            <p className={detailKicker}>{status}</p>
            <h1 className={detailTitle}>{treatment.medication}</h1>
            <p className={detailText}>
              {[
                `${formatDose(treatment.doseAmount, treatment.doseUnit, treatment.doseUnitOther)} ${t.routesLower[treatment.route ?? ""] ?? ""}`.trim(),
                formatEvery(treatment),
              ].join(", ")}
            </p>
          </div>
          <BigNumber value={String(treatment.given)}>
            {t.detail.board.given(total)}
            {treatment.skipped > 0 ? (
              <>
                <br />
                {t.care.skipped(treatment.skipped)}
              </>
            ) : null}
          </BigNumber>
          <DoseBar doses={views} given={treatment.given} total={total} />
          {canAct ? (
            <>
              <GiveNext doses={views} animalName={animal.name} today={today} />
              <div className={styles.actions}>
                <FormLink look="outline" href={`/mis-mascotas/${animal.id}/registrar/tratamiento?desde=${treatment.id}`}>
                  {t.detail.changeSchedule}
                </FormLink>
                <FinishButton petId={animal.id} medication={treatment.medication} finish={finishTreatment.bind(null, animal.id, treatment.id)} />
              </div>
            </>
          ) : null}
        </>
      }
    >
      <Block>
        <DoseBoard doses={views} animalName={animal.name} today={today} />
        {zone !== myTimeZone ? <p>{t.detail.timeZoneNote(zone)}</p> : null}
      </Block>
      <div className={detailPair}>
        <Block tone="accent" title={t.detail.board.info} id="info-title">
          <Facts rows={facts.filter((row) => row.value)} />
        </Block>
        {animal.isTutor ? (
          <LinkedDocuments
            animalId={animal.id}
            petName={animal.name}
            documents={attached}
            canEdit={animal.canKeep}
            attach={treatment.status === "voided" || !animal.canKeep ? undefined : `tratamiento=${treatment.id}`}
            freshId={typeof query.documento === "string" ? query.documento : undefined}
            tone="tint"
            title={canAct ? t.detail.board.documents : undefined}
          >
            {canAct ? (
              <CalendarButton
                petId={animal.id}
                href={`/mis-mascotas/${animal.id}/tratamientos/${treatment.id}/calendario`}
                medication={treatment.medication}
                remaining={remaining}
              />
            ) : null}
          </LinkedDocuments>
        ) : null}
      </div>
      <ArrivalToast message={notice} value={query.aviso} />
    </DetailPage>
  );
}
