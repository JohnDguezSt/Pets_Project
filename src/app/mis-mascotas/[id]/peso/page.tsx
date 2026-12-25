import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { documentView, placeholderTitles } from "@/features/documents/views";
import { recordWeightHere } from "@/features/health/actions";
import { formatRecordDate, formatWeight, formatWeightChange } from "@/features/health/format";
import { KindDot, recordHref } from "@/features/health/HealthParts";
import { recordViews } from "@/features/health/record-view";
import { RecordWindow } from "@/features/health/RecordWindow";
import { summarize } from "@/features/health/summary";
import { WeightChart } from "@/features/health/WeightChart";
import { WeightQuickForm } from "@/features/health/WeightQuickForm";
import { AppShell } from "@/features/shell/AppShell";
import split from "@/features/shell/Split.module.css";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyPartyId, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import styles from "./page.module.css";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.kinds.weight.label,
  robots: { index: false },
};

/** Peso: último valor, gráfica con 3 pesos o más y tabla (maqueta, sección 14). En escritorio, el registro va al lado. */
export default function WeightPage(
  props: PageProps<"/mis-mascotas/[id]/peso">,
) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<WeightLoading />}>
        <Weight {...props} />
      </Suspense>
    </AppShell>
  );
}

function WeightLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={split.page}>
      <Skeleton className={styles.titleSkeleton} width="50%" />
      <div className={split.split}>
        <div className={split.main}>
          <Skeleton className={styles.headSkeleton} width="60%" />
          <Skeleton className={styles.chartSkeleton} />
        </div>
        <Skeleton className={styles.chartSkeleton} />
      </div>
    </Loading>
  );
}

async function Weight({ params, searchParams }: PageProps<"/mis-mascotas/[id]/peso">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/peso`);
  const [animal, records, timeZone, query, documents, partyId] = await Promise.all([
    getMyAnimal(id),
    listHealthRecords(id),
    getMyTimeZone(user.id),
    searchParams,
    listDocuments(id),
    getMyPartyId(user.id),
  ]);
  if (!animal) notFound();
  const today = toIsoDate(todayIn(timeZone));

  // Solo pesos vigentes (lo anulado queda en el Historial); hoy no importa aquí.
  const { weights } = summarize(records, "");
  const last = weights[0];
  const first = weights.at(-1);

  return (
    <div className={`${split.page} ${appear}`}>
      <ScreenBar
        back={{ href: `/mis-mascotas/${animal.id}`, label: t.backToProfile }}
      >
        {t.weightPage.title(animal.name)}
      </ScreenBar>

      {query.aviso === "peso" ? (
        // Con otro peso vuelve a entrar, y a anunciarse.
        <Alert key={weights.length} tone="success" announce="polite">
          {t.saved.weight}
        </Alert>
      ) : null}

      <div className={split.split}>
        <div className={split.main}>
          <section className={`${split.card} ${styles.chartCard}`} aria-label={t.weightPage.last}>
            {last?.weight ? (
              <>
                <div className={styles.head}>
                  <KindDot kind="weight" size="lg" />
                  <div>
                    <p className={styles.label}>{t.weightPage.last}</p>
                    <p className={styles.value}>{formatWeight(last.weight)}</p>
                    <p className={styles.date}>
                      {formatRecordDate(last.occurredOn, last.precision)}
                      {first && first !== last ? (
                        <span className={styles.change}> · {formatWeightChange(first, last)}</span>
                      ) : null}
                    </p>
                  </div>
                </div>

                {weights.length >= 3 ? (
                  <>
                    <div className={styles.compact}>
                      <WeightChart name={animal.name} weights={weights} unit={last.weight.unit} />
                    </div>
                    <div className={styles.large}>
                      <WeightChart name={animal.name} weights={weights} unit={last.weight.unit} large />
                    </div>
                  </>
                ) : (
                  <p className={styles.hint}>{t.weightPage.fewPoints}</p>
                )}
              </>
            ) : (
              <p className={styles.hint}>{t.weightPage.empty}</p>
            )}
          </section>
        </div>

        <div className={split.side}>
          {animal.canEdit ? (
            <section className={`${split.card} ${split.wideOnly}`} aria-labelledby="weight-register">
              <h2 id="weight-register" className={split.cardTitle}>
                {t.weightPage.registerWeight}
              </h2>
              {/* Al guardar empieza de cero. */}
              <WeightQuickForm
                key={weights.length}
                action={recordWeightHere.bind(null, animal.id)}
                today={today}
                unit={last?.weight?.unit ?? "kg"}
              />
            </section>
          ) : null}

          {weights.length > 0 ? (
            <section className={split.card} aria-label={t.weightPage.history}>
              <h2 className={split.cardTitle}>{t.weightPage.history}</h2>
              <RecordWindow
                animalId={animal.id}
                name={animal.name}
                records={recordViews(records.filter((item) => item.kind === "weight"), {
                  partyId,
                  timeZone,
                  documentsOf: (recordId) =>
                    documents
                      .filter((item) => item.recordId === recordId)
                      .map((item) => documentView(item, today, { records, treatments: [] })),
                })}
                today={today}
                suggestions={[]}
                placeholders={placeholderTitles(today)}
                canEdit={animal.canEdit}
                documents={animal.isTutor ? (animal.canKeep ? "add" : "read") : "none"}
              >
                <table className={styles.table}>
                  <caption className="visuallyHidden">
                    {t.weightPage.tableCaption}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{t.weightPage.columns.date}</th>
                      <th scope="col">{t.weightPage.columns.how}</th>
                      <th scope="col">{t.weightPage.columns.weight}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weights.map((record) => (
                      <tr key={record.id}>
                        <td>
                          <Link href={recordHref(record)}>
                            {formatRecordDate(
                              record.occurredOn,
                              record.precision,
                              "short",
                            )}
                          </Link>
                        </td>
                        <td>{t.methodsShort[record.weight!.method]}</td>
                        <td>{formatWeight(record.weight!)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </RecordWindow>
            </section>
          ) : null}

          {animal.canEdit ? (
            <div className={split.phoneOnly}>
              <ButtonLink href={`/mis-mascotas/${animal.id}/registrar/peso`} block>
                <Icon name="plus" />
                {t.weightPage.registerWeight}
              </ButtonLink>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
