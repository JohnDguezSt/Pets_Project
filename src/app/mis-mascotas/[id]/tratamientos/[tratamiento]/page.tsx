import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { Icon } from "@/design-system/icons";
import { Alert, appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { toDoseView } from "@/features/agenda/model";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { LinkedDocuments } from "@/features/documents/LinkedDocuments";
import { documentView } from "@/features/documents/views";
import { AppShell } from "@/features/shell/AppShell";
import split from "@/features/shell/Split.module.css";
import { finishTreatment } from "@/features/treatments/actions";
import { Progress, TreatmentDot } from "@/features/treatments/CareList";
import { DoseBoard } from "@/features/treatments/DoseBoard";
import { formatDose, formatFrequency, formatRange, formatSchedule, formatTime, lastCivilDay, localParts, formatDayShort, plannedDoses } from "@/features/treatments/format";
import { CalendarButton, FinishButton, TreatmentActions } from "@/features/treatments/TreatmentActions";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { getTreatment, type TreatmentDose } from "@/server/treatments";
import styles from "./page.module.css";

const t = getMessages().treatments;
const SHOWN = 6;

export const metadata: Metadata = {
  title: getMessages().health.kinds.treatment.label,
  robots: { index: false },
};

/** Detalle de un tratamiento (maqueta, sección 16): pauta, avance, tomas y acciones. En escritorio, dos columnas. */
export default function TreatmentPage(props: PageProps<"/mis-mascotas/[id]/tratamientos/[tratamiento]">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Detail {...props} />
      </Suspense>
    </AppShell>
  );
}

function DetailLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.page}>
      <Skeleton className={styles.titleSkeleton} width="50%" />
      <Skeleton className={styles.rowSkeleton} />
      <Skeleton className={styles.rowSkeleton} />
      <Skeleton className={styles.rowSkeleton} />
    </Loading>
  );
}

/** «Administrada 8:04», «Omitida: no se dejó», «Pendiente», «Cancelada». */
function doseText(dose: TreatmentDose, timeZone: string): string {
  const s = t.detail.doseStatus;
  if (dose.status === "given") return s.given(dose.givenAt ? formatTime(localParts(dose.givenAt, timeZone).time) : "");
  if (dose.status === "skipped") return dose.skipReason ? `${s.skipped}: ${t.detail.skipReasons[dose.skipReason]}` : s.skipped;
  return s[dose.status];
}

const doseIcon = { given: "check", skipped: "ban", pending: "calendar", cancelled: "x" } as const;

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

  // Tomas hasta hoy, de la más reciente a la más antigua; «Ver todas» muestra también las que faltan.
  const all = query.tomas === "todas";
  const ordered = [...doses].reverse();
  const upToToday = ordered.filter((dose) => localParts(dose.scheduledAt, zone).date <= today);
  const list = all ? ordered : upToToday.slice(0, SHOWN);
  const remaining = doses.filter((dose) => dose.status === "pending" && !dose.extra && dose.scheduledAt > now).length;

  const scheduleText = [formatSchedule(treatment), treatment.route ? t.routesLower[treatment.route] : ""]
    .filter(Boolean)
    .join(", ");
  const frequency = formatFrequency(treatment);
  const canAct = active && animal.canEdit;
  const finish = finishTreatment.bind(null, animal.id, treatment.id);
  const changeHref = `/mis-mascotas/${animal.id}/registrar/tratamiento?desde=${treatment.id}` as const;
  const board = doses.map((dose) =>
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
  const info: [string, string | null][] = [
    [t.detail.board.pet, animal.name],
    [
      t.detail.board.dose,
      [formatDose(treatment.doseAmount, treatment.doseUnit, treatment.doseUnitOther), treatment.route ? t.routesLower[treatment.route] : ""]
        .filter(Boolean)
        .join(", "),
    ],
    [t.detail.board.schedule, frequency.charAt(0).toUpperCase() + frequency.slice(1)],
    [t.detail.period, formatRange(start, end)],
    [t.detail.board.prescribedBy, treatment.prescribedBy],
    [t.detail.board.text, treatment.instructions],
  ];
  const base = `/mis-mascotas/${animal.id}/tratamientos/${treatment.id}`;

  return (
    <div className={`${styles.page} ${appear}`}>
      <ScreenBar
        back={{ href: `/mis-mascotas/${animal.id}?vista=salud`, label: t.detail.back }}
        lead={
          <span className={split.wideOnly}>
            <TreatmentDot finished={!active} />
          </span>
        }
        actions={
          canAct ? (
            <div className={split.wideOnly}>
              <div className={styles.barActions}>
                <ButtonLink href={changeHref} variant="secondary">
                  {t.detail.changeSchedule}
                </ButtonLink>
                <FinishButton finish={finish} inBar />
              </div>
            </div>
          ) : null
        }
      >
        {treatment.medication}
      </ScreenBar>

      {notice ? (
        <Alert tone="success" announce="polite">
          {notice}
        </Alert>
      ) : null}

      <div className={styles.head} data-active={active || undefined}>
        <TreatmentDot finished={!active} />
        <p className={styles.sub}>
          {t.forAnimal(animal.name)} ·{" "}
          {active ? t.detail.statusActive(formatDayShort(end)) : t.detail.statusFinished(formatDayShort(treatment.finishedAt ? localParts(treatment.finishedAt, zone).date : end))}
        </p>
      </div>

      <div className={split.phoneOnly}>
        <Progress item={treatment} today={today} />
      </div>

      <div className={styles.columns}>
        <section className={`${split.wideOnly} ${styles.boardCard}`} aria-label={t.detail.doses}>
          <DoseBoard doses={board} animalName={animal.name} today={today} given={treatment.given} total={plannedDoses(treatment)} />
        </section>

        <div className={styles.side}>
          <section className={`${split.wideOnly} ${styles.infoCard}`} aria-labelledby="info-title">
            <h2 id="info-title" className={styles.cardTitle}>
              {t.detail.board.info}
            </h2>
            <dl className={styles.info}>
              {info.map(([label, value]) =>
                value ? (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </section>

          <div className={split.phoneOnly}>
            <dl className={styles.rows}>
              <div className={styles.row}>
                <dt>{t.detail.doseAndSchedule}</dt>
                <dd>{scheduleText}</dd>
              </div>
              <div className={styles.row}>
                <dt>{t.detail.period}</dt>
                <dd>{formatRange(start, end)}</dd>
              </div>
              {treatment.instructions ? (
                <div className={styles.row}>
                  <dt>{t.detail.instructions}</dt>
                  <dd>{treatment.instructions}</dd>
                </div>
              ) : null}
              {treatment.prescribedBy ? (
                <div className={styles.row}>
                  <dt>{t.detail.prescribedBy}</dt>
                  <dd>{treatment.prescribedBy}</dd>
                </div>
              ) : null}
            </dl>
          </div>
          {zone !== myTimeZone ? <p className={styles.note}>{t.detail.timeZoneNote(zone)}</p> : null}

          {animal.isTutor ? (
            <LinkedDocuments
              animalId={animal.id}
              petName={animal.name}
              documents={attached}
              canEdit={animal.canKeep}
              addQuery={treatment.status === "voided" || !animal.canKeep ? undefined : `tratamiento=${treatment.id}`}
              freshId={typeof query.documento === "string" ? query.documento : undefined}
              className={split.card}
              wideTitle={canAct ? t.detail.board.documents : undefined}
              extra={canAct ? <CalendarButton href={`${base}/calendario`} remaining={remaining} block /> : undefined}
            />
          ) : null}

          <div className={split.phoneOnly}>
            <section className={styles.doses} aria-labelledby="doses-title">
              <div className={styles.dosesHead}>
                <h2 id="doses-title" className={styles.dosesTitle}>
                  {t.detail.doses}
                </h2>
                {doses.length > list.length || all ? (
                  <Link href={all ? base : `${base}?tomas=todas`} className={styles.link} scroll={false}>
                    {all ? t.detail.showLess : t.detail.showAll(doses.length)}
                  </Link>
                ) : null}
              </div>
              <ul role="list" className={`${styles.doseList} enterList`}>
                {list.map((dose) => {
                  const { date, time } = localParts(dose.scheduledAt, zone);
                  return (
                    <li key={dose.id} className={styles.dose} data-status={dose.status}>
                      <span className={styles.doseDay}>{date === today ? t.detail.today : formatDayShort(date)}</span>
                      <span className={styles.doseText}>
                        {dose.extra ? `${t.detail.extra} · ` : ""}
                        {formatTime(time)} · {doseText(dose, zone)}
                      </span>
                      <Icon name={doseIcon[dose.status]} size="sm" className={styles.doseIcon} />
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {canAct ? (
            <div className={split.phoneOnly}>
              <TreatmentActions calendarHref={`${base}/calendario`} changeHref={changeHref} remaining={remaining} finish={finish} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
