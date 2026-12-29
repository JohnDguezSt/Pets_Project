import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Block } from "@/design-system/patterns";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { BigNumber, DetailLoading, DetailPage, detailHead, detailKicker, detailPair, detailText, detailTitle } from "@/features/animals/DetailPage";
import { documentView, placeholderTitles } from "@/features/documents/views";
import { FormLink } from "@/features/forms/FormShell";
import { recordWeightHere } from "@/features/health/actions";
import { formatAxisMonth, formatRecordDate, formatWeight, gramsTo, weightChange } from "@/features/health/format";
import { CareSpot } from "@/features/health/CareArt";
import { HealthForm } from "@/features/health/HealthForm";
import { recordHref } from "@/features/health/HealthParts";
import { recordViews } from "@/features/health/record-view";
import { RecordWindow } from "@/features/health/RecordWindow";
import { summarize } from "@/features/health/summary";
import { FewWeights, WeightChart, type WeightPoint } from "@/features/health/WeightChart";
import { AppShell } from "@/features/shell/AppShell";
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

/** Peso: el último en el panel, cómo ha cambiado y todos sus registros. En computadora se registra ahí mismo. */
export default function WeightPage(props: PageProps<"/mis-mascotas/[id]/peso">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Weight {...props} />
      </Suspense>
    </AppShell>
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
  const { weights } = summarize(records);
  const [last, previous] = weights;
  const unit = last?.weight?.unit ?? "kg";
  const change = last && previous ? weightChange(previous, last) : null;
  const points: WeightPoint[] = weights.toReversed().map((record) => ({
    date: record.occurredOn,
    value: gramsTo(record.weight!.grams, unit),
    label: formatWeight({ ...record.weight!, unit, value: gramsTo(record.weight!.grams, unit) }),
    day: formatRecordDate(record.occurredOn, record.precision, "short"),
    month: formatAxisMonth(record.occurredOn),
  }));
  const years = [weights.at(-1), last].map((record) => record?.occurredOn.slice(0, 4) ?? "");

  return (
    <DetailPage
      back={{ href: `/mis-mascotas/${animal.id}`, label: t.backToProfile }}
      pet={animal}
      panel={
        <>
          <h1 className={detailKicker}>{t.weightPage.title(animal.name)}</h1>
          {last?.weight ? (
            <BigNumber value={formatWeight(last.weight).replace(/ \S+$/, "")}>
              {t.units[unit]}
              <br />
              {t.weightPage.on(formatRecordDate(last.occurredOn, last.precision, "short"))}
            </BigNumber>
          ) : (
            <div className={styles.empty}>
              <CareSpot kind="weight" />
              <div>
                <p className={detailTitle}>{t.weightPage.empty}</p>
                <p className={detailText}>{t.weightPage.emptyText}</p>
              </div>
            </div>
          )}
          {change && previous ? (
            <p className={styles.change}>
              <Icon name="weight" />
              <span>
                {t.weightPage.since(formatRecordDate(previous.occurredOn, previous.precision, "short"))}
                <b>{change.value > 0 ? t.weightPage.up(change.amount) : change.value < 0 ? t.weightPage.down(change.amount) : t.weightPage.same}</b>
              </span>
            </p>
          ) : null}
          {animal.canEdit ? (
            <div className={styles.register}>
              <FormLink look="solid" href={`/mis-mascotas/${animal.id}/registrar/peso`}>
                <Icon name="plus" />
                {t.weightPage.registerWeight}
              </FormLink>
            </div>
          ) : null}
        </>
      }
    >
      {points.length > 1 ? (
        <Block>
          <div className={detailHead}>
            <h2>{t.weightPage.chart}</h2>
            <p>
              {t.weightPage.chartOf(
                years[0] === years[1] ? t.weightPage.allYear(years[0]!) : t.weightPage.yearsRange(years[0]!, years[1]!),
                t.units[unit],
              )}
            </p>
          </div>
          <WeightChart
            points={points}
            label={t.weightPage.chartLabel(animal.name, points[0]!.day, points.at(-1)!.day, points[0]!.label, points.at(-1)!.label)}
          />
        </Block>
      ) : null}
      <div className={detailPair}>
        {animal.canEdit ? (
          <Block tone="tint" title={t.weightPage.registerWeight} id="weight-register" className={styles.form}>
            {/* Al guardar empieza de cero. */}
            <HealthForm
              key={weights.length}
              kind="weight"
              look="short"
              action={recordWeightHere.bind(null, animal.id)}
              today={today}
              initialValues={{ unit }}
              previousWeight={last?.weight ? t.previousWeight(formatWeight(last.weight), formatRecordDate(last.occurredOn, "day", "short")) : undefined}
            />
          </Block>
        ) : null}
        {weights.length < 2 ? (
          <Block tone="accent">
            <FewWeights />
          </Block>
        ) : null}
        {weights.length > 0 ? (
          <Block tone="accent" title={t.weightPage.history} id="weight-history">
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
              placeholders={placeholderTitles(today)}
              canEdit={animal.canEdit}
              documents={animal.isTutor ? (animal.canKeep ? "add" : "read") : "none"}
            >
              <table className={styles.table}>
                <caption className="visuallyHidden">{t.weightPage.tableCaption}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.weightPage.columns.date}</th>
                    <th scope="col">{t.weightPage.columns.weight}</th>
                    <th scope="col">{t.weightPage.columns.change}</th>
                  </tr>
                </thead>
                <tbody>
                  {weights.map((record, index) => {
                    const before = weights[index + 1];
                    return (
                      <tr key={record.id}>
                        <td>
                          <Link href={recordHref(record)}>{formatRecordDate(record.occurredOn, record.precision, "short")}</Link>
                        </td>
                        <td>{formatWeight(record.weight!)}</td>
                        <td>{before ? weightChange(before, record).signed : t.weightPage.firstOne}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </RecordWindow>
          </Block>
        ) : null}
      </div>
      <ArrivalToast message={query.aviso === "peso" ? t.saved.weight : null} value={query.aviso} />
    </DetailPage>
  );
}
