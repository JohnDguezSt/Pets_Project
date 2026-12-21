import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { formatRecordDate, formatWeight } from "@/features/health/format";
import { KindDot, recordHref } from "@/features/health/HealthParts";
import { summarize } from "@/features/health/summary";
import { WeightChart } from "@/features/health/WeightChart";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listHealthRecords } from "@/server/health";
import Link from "next/link";
import styles from "./page.module.css";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.kinds.weight.label,
  robots: { index: false },
};

/** Peso: último valor, gráfica con 3 pesos o más y tabla (maqueta, sección 14). */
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
    <Loading label={getMessages().ui.loadingProfile} className={styles.page}>
      <Skeleton className={styles.titleSkeleton} width="50%" />
      <Skeleton className={styles.headSkeleton} width="60%" />
      <Skeleton className={styles.chartSkeleton} />
    </Loading>
  );
}

async function Weight({ params }: PageProps<"/mis-mascotas/[id]/peso">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/peso`);
  const [animal, records] = await Promise.all([
    getMyAnimal(id),
    listHealthRecords(id),
  ]);
  if (!animal) notFound();

  // Solo pesos vigentes (lo anulado queda en el Historial); hoy no importa aquí.
  const { weights } = summarize(records, "");
  const last = weights[0];

  return (
    <div className={`${styles.page} ${appear}`}>
      <ScreenBar
        back={{ href: `/mis-mascotas/${animal.id}`, label: t.backToProfile }}
      >
        {t.weightPage.title(animal.name)}
      </ScreenBar>

      {last?.weight ? (
        <>
          <div className={styles.head}>
            <KindDot kind="weight" size="lg" />
            <div>
              <p className={styles.label}>{t.weightPage.last}</p>
              <p className={styles.value}>{formatWeight(last.weight)}</p>
              <p className={styles.date}>
                {formatRecordDate(last.occurredOn, last.precision)}
              </p>
            </div>
          </div>

          {weights.length >= 3 ? (
            <WeightChart
              name={animal.name}
              weights={weights}
              unit={last.weight.unit}
            />
          ) : (
            <p className={styles.hint}>{t.weightPage.fewPoints}</p>
          )}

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
        </>
      ) : (
        <p className={styles.hint}>{t.weightPage.empty}</p>
      )}

      {animal.canEdit ? (
        <ButtonLink href={`/mis-mascotas/${animal.id}/registrar/peso`} block>
          <Icon name="plus" />
          {t.weightPage.registerWeight}
        </ButtonLink>
      ) : null}
    </div>
  );
}
