import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { Icon } from "@/design-system/icons";
import { Alert, appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { locale, getMessages } from "@/i18n";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { LinkedDocuments } from "@/features/documents/LinkedDocuments";
import { documentView } from "@/features/documents/views";
import { voidHealth } from "@/features/health/actions";
import { formatRecordDate, formatWeight } from "@/features/health/format";
import { KindDot } from "@/features/health/HealthParts";
import { VoidDialog } from "@/features/health/VoidDialog";
import { AppShell } from "@/features/shell/AppShell";
import { getMyAnimal, getMyPartyId, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import {
  getHealthRecord,
  type HealthRecord,
  type HealthRecordVersion,
} from "@/server/health";
import styles from "./page.module.css";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.detail.kinds.vaccine,
  robots: { index: false },
};

/** Detalle de un registro (maqueta, sección 14): datos, procedencia y versiones. */
export default function RecordPage(
  props: PageProps<"/mis-mascotas/[id]/registros/[registro]">,
) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<RecordLoading />}>
        <RecordDetail {...props} />
      </Suspense>
    </AppShell>
  );
}

function RecordLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.page}>
      <Skeleton className={styles.titleSkeleton} width="40%" />
      <Skeleton className={styles.headSkeleton} width="70%" />
      <Skeleton className={styles.rowSkeleton} />
      <Skeleton className={styles.rowSkeleton} />
    </Loading>
  );
}

/** Título grande del registro: el nombre de la vacuna, el peso o «Nota». */
function heading(record: Pick<HealthRecord, "kind" | "vaccine" | "weight">) {
  if (record.kind === "vaccine" && record.vaccine) return record.vaccine.name;
  if (record.kind === "weight" && record.weight)
    return formatWeight(record.weight);
  return t.detail.kinds[record.kind];
}

/** Datos del registro (o de una versión anterior) como lista de términos. */
function Fields({
  data,
}: {
  data: Pick<HealthRecord, "kind" | "note"> &
    Pick<HealthRecordVersion, "vaccine" | "weight">;
}) {
  const rows: { label: string; value: string }[] = [];
  if (data.kind === "vaccine") {
    if (data.vaccine?.nextDueOn)
      rows.push({
        label: t.detail.nextDue,
        value: formatRecordDate(data.vaccine.nextDueOn, "day"),
      });
    rows.push({
      label: t.detail.administeredBy,
      value: data.vaccine?.administeredBy ?? t.detail.notRecorded,
    });
  }
  if (data.kind === "weight" && data.weight)
    rows.push({ label: t.detail.method, value: t.methods[data.weight.method] });
  if (data.note)
    rows.push({
      label: data.kind === "note" ? t.detail.kinds.note : t.detail.note,
      value: data.note,
    });
  return (
    <dl className={styles.rows}>
      {rows.map((row) => (
        <div key={row.label} className={styles.row}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

async function RecordDetail({
  params,
  searchParams,
}: PageProps<"/mis-mascotas/[id]/registros/[registro]">) {
  const { id, registro } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/registros/${registro}`);
  const [animal, found, timeZone, partyId, documents, query] = await Promise.all([
    getMyAnimal(id),
    getHealthRecord(id, registro),
    getMyTimeZone(user.id),
    getMyPartyId(user.id),
    listDocuments(id),
    searchParams,
  ]);
  if (!animal || !found) notFound();
  const { record, versions } = found;

  const instant = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone,
    }).format(new Date(iso));
  const voided = record.status === "voided";
  const notice = { corregido: t.notices.corrected, anulado: t.notices.voided, documento: getMessages().documents.saved }[
    String(query.aviso)
  ];
  const today = toIsoDate(todayIn(timeZone));
  const attached = documents
    .filter((item) => item.recordId === record.id)
    .map((item) => documentView(item, today, { records: [record], treatments: [] }));
  const corrections = record.version - 1;

  return (
    <div className={`${styles.page} ${appear}`}>
      <ScreenBar
        back={{
          href: `/mis-mascotas/${animal.id}?vista=salud#historial`,
          label: t.detail.backToHistory,
        }}
      >
        {t.detail.kinds[record.kind]}
      </ScreenBar>

      {notice ? (
        <Alert tone="success" announce="polite">
          {notice}
        </Alert>
      ) : null}

      <div className={styles.head}>
        <KindDot kind={record.kind} voided={voided} size="lg" />
        <div className={styles.headText}>
          <h2 className={styles.name} data-voided={voided || undefined}>
            {heading(record)}
          </h2>
          <p className={styles.sub}>
            {animal.name} ·{" "}
            {formatRecordDate(record.occurredOn, record.precision)}
          </p>
        </div>
      </div>

      {voided && record.voidReason && record.voidedAt ? (
        <Alert tone="warning" title={t.detail.voidedTitle}>
          {t.detail.voidedText(
            record.voidNote
              ? `${t.voidReasons[record.voidReason]}: ${record.voidNote}`
              : t.voidReasons[record.voidReason],
            instant(record.voidedAt),
          )}
        </Alert>
      ) : null}

      <Fields data={record} />

      {animal.isTutor ? (
        <LinkedDocuments
          animalId={animal.id}
          petName={animal.name}
          documents={attached}
          canEdit={animal.canKeep}
          addQuery={voided || !animal.canKeep ? undefined : `registro=${record.id}`}
          freshId={typeof query.documento === "string" ? query.documento : undefined}
        />
      ) : null}

      <section className={styles.provenance} aria-labelledby="provenance-title">
        <h3 id="provenance-title" className={styles.provenanceTitle}>
          {t.detail.provenance}
        </h3>
        <p className={styles.provenanceRow}>
          <Icon name="user" size="sm" />
          {record.createdBy && record.createdBy === partyId
            ? t.detail.createdByYou(instant(record.createdAt))
            : t.detail.createdByOther(instant(record.createdAt))}
        </p>
        {animal.isTutor ? (
          <p className={styles.provenanceRow}>
            <Icon name="fileText" size="sm" />
            {attached.length > 0 ? t.detail.withDocument : t.detail.noDocument}
          </p>
        ) : null}
        <p className={styles.provenanceRow}>
          <Icon name="history" size="sm" />
          {corrections > 0
            ? t.detail.correctedTimes(corrections)
            : t.detail.neverCorrected}
        </p>
        {versions.length > 0 ? (
          <details className={styles.versions}>
            <summary className={styles.versionsToggle}>
              {t.detail.seeVersions(versions.length)}
            </summary>
            {versions.map((version) => (
              <div key={version.version} className={styles.version}>
                <h4 className={styles.versionTitle}>
                  {t.detail.versionTitle(
                    version.version,
                    instant(version.replacedAt),
                  )}
                </h4>
                <p className={styles.versionMain}>
                  {heading({
                    kind: record.kind,
                    vaccine: version.vaccine,
                    weight: version.weight
                      ? { ...version.weight, grams: 0 }
                      : null,
                  })}
                  {" · "}
                  {formatRecordDate(version.occurredOn, version.precision)}
                </p>
                <Fields
                  data={{
                    kind: record.kind,
                    note: version.note,
                    vaccine: version.vaccine,
                    weight: version.weight,
                  }}
                />
              </div>
            ))}
          </details>
        ) : null}
      </section>

      {animal.canEdit && !voided ? (
        <div className={styles.actions}>
          <ButtonLink
            href={`/mis-mascotas/${animal.id}/registros/${record.id}/corregir`}
            variant="secondary"
            block
          >
            <Icon name="pencil" />
            {t.detail.correct}
          </ButtonLink>
          <VoidDialog action={voidHealth.bind(null, animal.id, record.id)} />
        </div>
      ) : null}
    </div>
  );
}
