import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { MAX_SHEETS } from "@/domain/documents/documents";
import { BigNumber, DetailLoading, DetailPage, detailHead, detailNote, detailText, detailTitle } from "@/features/animals/DetailPage";
import { visitQuestions } from "@/features/care/visit-questions";
import { AddDocument } from "@/features/documents/AddDocument";
import styles from "@/features/documents/Card.module.css";
import { CardDownload, CardSheets } from "@/features/documents/CardParts";
import { linkOptions } from "@/features/documents/links";
import { documentView, placeholderTitles } from "@/features/documents/views";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { formatRecordDate, formatWeight } from "@/features/health/format";
import { recordHref } from "@/features/health/HealthParts";
import { recordViews } from "@/features/health/record-view";
import { RecordWindow } from "@/features/health/RecordWindow";
import { RegisterWindow } from "@/features/health/RegisterWindow";
import { summarize } from "@/features/health/summary";
import { AppShell } from "@/features/shell/AppShell";
import { VetNames } from "@/features/vets/VetField";
import { vaccineAid } from "@/features/health/vaccine-aid";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyPartyId, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";
import { listMyVeterinarians } from "@/server/veterinarians";

const documentTexts = getMessages().documents;
const t = documentTexts.cardPage;
const health = getMessages().health;

export const metadata: Metadata = { title: documentTexts.card, robots: { index: false } };

/** Cartilla: sus hojas completas y las vacunas que se anotaron, para no buscarlas en las fotos. */
export default function CardPage(props: PageProps<"/mis-mascotas/[id]/cartilla">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Card {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Card({ params, searchParams }: PageProps<"/mis-mascotas/[id]/cartilla">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/cartilla`);
  const [animal, documents, records, treatments, timeZone, partyId, vets, query] = await Promise.all([
    getMyAnimal(id),
    listDocuments(id),
    listHealthRecords(id),
    listTreatments(id),
    getMyTimeZone(user.id),
    getMyPartyId(user.id),
    listMyVeterinarians(),
    searchParams,
  ]);
  // La cartilla es un documento: solo la ve su tutor.
  if (!animal || !animal.isTutor) notFound();

  const today = toIsoDate(todayIn(timeZone));
  const linkable = { records, treatments };
  const saved = documents.find((item) => item.kind === "vaccination_card");
  const card = saved ? documentView(saved, today, linkable) : null;
  const dayOf = (instant: string) => formatRecordDate(toIsoDate(todayIn(timeZone, new Date(instant))), "day", "short");
  const dates = saved?.sheets.map((sheet) => dayOf(sheet.createdAt)) ?? [];
  const latest = saved?.sheets.map((sheet) => sheet.createdAt).toSorted().at(-1);
  const room = animal.canKeep && (saved?.sheets.length ?? 0) < MAX_SHEETS;
  const vaccines = records.filter((record) => record.kind === "vaccine" && record.status === "active");
  const questions = animal.canEdit ? (await visitQuestions(animal, timeZone)).questions : [];
  const aid = vaccineAid(animal, records);
  const placeholders = placeholderTitles(today);
  const { lastWeight } = summarize(records, today);
  const notice = {
    vacuna: health.saved.vaccine,
    documento: documentTexts.saved,
    cartilla: documentTexts.sheetsSaved,
  }[String(query.aviso)];

  const page = (
    <DetailPage
      back={{ href: `/mis-mascotas/${animal.id}?vista=documentos`, label: documentTexts.form.back }}
      pet={animal}
      panel={
        <>
          <h1 className={detailTitle}>{documentTexts.cardTitle}</h1>
          {card && latest ? (
            <BigNumber value={String(card.sheets.length)}>
              {t.ofMax(MAX_SHEETS)}
              <br />
              {t.last(dayOf(latest))}
            </BigNumber>
          ) : (
            <p className={detailText}>{t.intro}</p>
          )}
          {room ? <AddDocument animalId={animal.id} label={t.add} icon="camera" query="tipo=cartilla" onPanel /> : null}
          {card ? <CardDownload card={card} petName={animal.name} /> : null}
          <p className={detailNote}>
            <Icon name="lock" />
            <span>{t.private}</span>
          </p>
        </>
      }
      message={
        notice ? (
          // Con otra hoja u otra vacuna vuelve a entrar, y a anunciarse.
          <Alert key={`${dates.length}${vaccines.length}`} tone="success" announce="polite">
            {notice}
          </Alert>
        ) : null
      }
    >
      <Block tone="tint">
        {card ? (
          <>
            <div className={detailHead}>
              <h2>{t.sheets}</h2>
              <p>{t.sheetsHint}</p>
            </div>
            <CardSheets
              animalId={animal.id}
              petName={animal.name}
              card={card}
              dates={dates}
              canEdit={animal.canKeep}
              canAdd={room}
            />
          </>
        ) : animal.canKeep ? (
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>{t.emptyTitle}</h2>
            <p>{t.emptyText(MAX_SHEETS)}</p>
            <AddDocument animalId={animal.id} label={t.addFirst} icon="camera" query="tipo=cartilla" />
          </div>
        ) : (
          <p className={styles.quiet}>{t.readOnlyEmpty}</p>
        )}
      </Block>
      {vaccines.length > 0 || (card && animal.canEdit) ? (
        <Block tone="accent">
          <div className={detailHead}>
            <h2>{t.vaccines}</h2>
            <p>{t.vaccinesHint}</p>
          </div>
          {vaccines.length > 0 ? (
            <ul role="list" className={styles.rows}>
              {vaccines.map((record) => (
                <li key={record.id}>
                  <EntryRow href={recordHref(record)} compact lead={<ArtDot icon="syringe" />} title={record.vaccine?.name ?? health.kinds.vaccine.label}>
                    <span>{formatRecordDate(record.occurredOn, record.precision, "short")}</span>
                  </EntryRow>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.quiet}>{t.noVaccines}</p>
          )}
          {animal.canEdit ? (
            <ButtonLink href={`/mis-mascotas/${animal.id}/registrar/vacuna`} variant="secondary">
              <Icon name="plus" />
              {t.addVaccine}
            </ButtonLink>
          ) : null}
        </Block>
      ) : null}
    </DetailPage>
  );

  return (
    <VetNames vets={vets}>
      <RecordWindow
        animalId={animal.id}
        name={animal.name}
        records={recordViews(vaccines, {
          partyId,
          timeZone,
          documentsOf: (recordId) =>
            documents.filter((item) => item.recordId === recordId).map((item) => documentView(item, today, linkable)),
        })}
        today={today}
        aid={aid}
        placeholders={placeholders}
        canEdit={animal.canEdit}
        documents={animal.canKeep ? "add" : "read"}
      >
        {animal.canEdit ? (
          <RegisterWindow
            animalId={animal.id}
            name={animal.name}
            photoUrl={animal.photoUrl}
            today={today}
            aid={aid}
            previousWeight={
              lastWeight?.weight
                ? health.previousWeight(formatWeight(lastWeight.weight), formatRecordDate(lastWeight.occurredOn, "day", "short"))
                : undefined
            }
            documents={{ hasCard: card !== null, links: linkOptions(linkable, ""), placeholders }}
            vets={vets}
            questions={questions}
            saved={records.length}
            fromCard
          >
            {page}
          </RegisterWindow>
        ) : (
          page
        )}
      </RecordWindow>
    </VetNames>
  );
}
