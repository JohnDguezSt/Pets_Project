import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { Facts, Loading, Skeleton } from "@/design-system/patterns";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { documentView } from "@/features/documents/views";
import { voidHealth } from "@/features/health/actions";
import { recordTitle } from "@/features/health/format";
import { recordHref } from "@/features/health/HealthParts";
import { recordRows, recordViews } from "@/features/health/record-view";
import { RecordDetail } from "@/features/health/RecordDetail";
import { AppShell } from "@/features/shell/AppShell";
import { PetPage } from "@/features/windows/PetSheet";
import { getMessages, locale } from "@/i18n";
import { getMyAnimal, getMyPartyId, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { getHealthRecord } from "@/server/health";
import styles from "./page.module.css";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.detail.kinds.vaccine,
  robots: { index: false },
};

/** Detalle de un registro: lo mismo que su ventana, con sus versiones anteriores. */
export default function RecordPage(
  props: PageProps<"/mis-mascotas/[id]/registros/[registro]">,
) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<RecordLoading />}>
        <Detail {...props} />
      </Suspense>
    </AppShell>
  );
}

function RecordLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.page}>
      <Skeleton className={styles.headSkeleton} />
      <Skeleton className={styles.rowSkeleton} />
      <Skeleton className={styles.rowSkeleton} />
    </Loading>
  );
}

async function Detail({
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
  // Una consulta tiene su propia página.
  if (record.kind === "visit") redirect(recordHref(record));

  const instant = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(iso));
  const notice = { corregido: t.notices.corrected, anulado: t.notices.voided, documento: getMessages().documents.saved }[
    String(query.aviso)
  ];
  const today = toIsoDate(todayIn(timeZone));
  const view = recordViews([record], { species: animal.speciesSlug,
    partyId,
    timeZone,
    documentsOf: () =>
      documents
        .filter((item) => item.recordId === record.id)
        .map((item) => documentView(item, today, { records: [record], treatments: [] })),
  })[0]!;

  return (
    <PetPage
      petId={animal.id}
      art={record.kind === "note" ? "diary" : record.kind}
      kicker={`${t.detail.kinds[record.kind]} · ${animal.name}`}
      title={view.title}
      back={{ href: `/mis-mascotas/${animal.id}?vista=salud#historial`, label: t.detail.backToHistory }}
    >
      <RecordDetail
        animalId={animal.id}
        petName={animal.name}
        record={view}
        documents={animal.isTutor ? (animal.canKeep ? "add" : "read") : "none"}
        freshDocument={typeof query.documento === "string" ? query.documento : undefined}
        onVoid={animal.canEdit ? voidHealth.bind(null, animal.id, record.id) : undefined}
        correct={`/mis-mascotas/${animal.id}/registros/${record.id}/corregir`}
        versions={
          versions.length > 0 ? (
            <details className={styles.versions}>
              <summary className={styles.versionsToggle}>{t.detail.seeVersions(versions.length)}</summary>
              {versions.map((version) => (
                <div key={version.version} className={styles.version}>
                  <h4 className={styles.versionTitle}>{t.detail.versionTitle(version.version, instant(version.replacedAt))}</h4>
                  <p className={styles.versionMain}>
                    {record.kind === "note"
                      ? version.note
                      : recordTitle({
                          kind: record.kind,
                          vaccine: version.vaccine,
                          parasite: version.parasite,
                          weight: version.weight ? { ...version.weight, grams: 0 } : null,
                        })}
                  </p>
                  <Facts rows={recordRows({ ...version, kind: record.kind })} />
                </div>
              ))}
            </details>
          ) : null
        }
      />
      <ArrivalToast message={view.voided ? null : notice} value={query.aviso} />
    </PetPage>
  );
}
