import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { Alert, appear, Loading, Skeleton } from "@/design-system/patterns";
import {
  ageFrom,
  parseCivilDate,
  todayIn,
  toIsoDate,
} from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { AddedNotice } from "@/features/animals/AddedNotice";
import { visitQuestions } from "@/features/care/visit-questions";
import { ConditionsRow } from "@/features/conditions/ConditionsRow";
import { conditionsSummary } from "@/features/conditions/format";
import { factsOf } from "@/features/celebrations/model";
import { FarewellOptions } from "@/features/farewell/FarewellOptions";
import { livedText } from "@/features/farewell/lived";
import { Memory } from "@/features/farewell/Memory";
import { RestoreButton } from "@/features/farewell/RestoreButton";
import { themOf } from "@/features/farewell/them";
import { GalleryProvider } from "@/features/gallery/Gallery";
import { PhotosTab } from "@/features/gallery/PhotosTab";
import { gallerySections, photoViews } from "@/features/gallery/views";
import { HealthSummaryCards, HistoryList, SectionTitle } from "@/features/health/HealthParts";
import { formatRecordDate, formatWeight } from "@/features/health/format";
import { recordViews } from "@/features/health/record-view";
import { RecordWindow } from "@/features/health/RecordWindow";
import { HealthTabs, type View } from "@/features/health/HealthTabs";
import { ActiveCare, AddCare } from "@/features/treatments/CareList";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { RegisterWindow } from "@/features/health/RegisterWindow";
import { summarize } from "@/features/health/summary";
import { DocumentsTab } from "@/features/documents/DocumentsTab";
import { linkOptions } from "@/features/documents/links";
import { documentView, documentViews, placeholderTitles } from "@/features/documents/views";
import { formatAge } from "@/features/animals/format-age";
import { AppShell } from "@/features/shell/AppShell";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { carePet } from "@/features/care/care-pet";
import { CareRow } from "@/features/care/CareRow";
import { HabitualVet } from "@/features/vets/HabitualVet";
import { vaccineAid } from "@/features/health/vaccine-aid";
import { VetNames } from "@/features/vets/VetField";
import { vetPets } from "@/features/vets/vet-view";
import { VisitCards } from "@/features/visits/VisitCards";
import { getMessages } from "@/i18n";
import { getAltar } from "@/server/altar";
import { getMyAnimal, getMyPartyId, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getCareState } from "@/server/care";
import { listConditions } from "@/server/conditions";
import { getDocumentUsage, listDocuments } from "@/server/documents";
import { listMyAppointments } from "@/server/appointments";
import { listPhotos } from "@/server/gallery";
import { type HealthRecord, listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";
import { listMyVeterinarians } from "@/server/veterinarians";
import styles from "./page.module.css";
import { PetPanel, PetPanelLoading } from "./PetPanel";

const t = getMessages().animalProfile;
const health = getMessages().health;
const saved = health.saved;
const documentTexts = getMessages().documents;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Perfil básico de un animal (M-03). */
export default function AnimalProfilePage(
  props: PageProps<"/mis-mascotas/[id]">,
) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<ProfileLoading />}>
        <Profile {...props} />
      </Suspense>
    </AppShell>
  );
}

/** El perfil mientras llegan los datos. */
function ProfileLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.profile}>
      <PetPanelLoading />
      <div className={styles.foldLoading}>
        <Skeleton onCard className={styles.rowLoading} />
        <Skeleton onCard className={styles.rowLoading} />
      </div>
    </Loading>
  );
}

const VIEWS: Record<string, View> = {
  salud: "health",
  // Direcciones de cuando eran dos pestañas.
  cuidados: "health",
  historial: "health",
  fotos: "photos",
  documentos: "documents",
};
const initialView = (slug: unknown): View => (typeof slug === "string" ? VIEWS[slug] : undefined) ?? "summary";

async function Profile({
  params,
  searchParams,
}: PageProps<"/mis-mascotas/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}`);
  const [animal, timeZone, query, records, treatments, photos, documents, usage, partyId, vets, animals, allVisits, care, conditions] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    searchParams,
    listHealthRecords(id),
    listTreatments(id),
    getMyTimeZone(user.id).then((zone) => listPhotos(id, zone)),
    listDocuments(id),
    getDocumentUsage(),
    getMyPartyId(user.id),
    listMyVeterinarians(),
    listMyAnimals(),
    listMyAppointments(),
    getMyTimeZone(user.id).then((zone) => getCareState(id, zone)),
    listConditions(id),
  ]);
  if (!animal) notFound();
  const pets = vetPets(animals);
  const visits = allVisits.filter((visit) => visit.animalId === animal.id);
  /** Falleció o fue adoptada: se consulta, pero ya no se registra. */
  const gone = animal.status !== "active";
  const altar = animal.status === "deceased" ? await getAltar(animal.id) : null;

  const notice = {
    guardado: t.saved,
    "guardado-sin-foto": t.savedNoPhoto,
    foto: t.photoSaved,
    fotos: t.photosSaved,
    "sin-foto": t.photoRemoved,
    vacuna: saved.vaccine,
    peso: saved.weight,
    nota: saved.note,
    documento: documentTexts.saved,
    "documento-cambios": documentTexts.updated,
    cartilla: documentTexts.sheetsSaved,
  }[String(query.aviso)];
  const today = todayIn(timeZone);
  const todayIso = toIsoDate(today);
  const facts = factsOf(animal);
  const views = photoViews(photos, animal.photoPath, animal.name, facts);
  // Lo que quedó activo sin tomas por venir ya no se muestra como vigente.
  const shownTreatments = gone
    ? treatments.map((item) => (item.status === "active" ? { ...item, status: "finished" as const } : item))
    : treatments;
  const finished = shownTreatments.filter((item) => item.status !== "active");
  const conditionsLine = conditionsSummary(conditions, animal.alerts);
  const conditionsRow = <ConditionsRow animal={animal} conditions={conditions} />;
  const active = treatments.filter((item) => item.status === "active").length;
  const documented = new Set(documents.flatMap((item) => item.recordId ?? []));
  const summary = summarize(records, todayIso);
  const { lastWeight } = summary;
  const age = animal.birthDatePrecision
    ? formatAge(ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today), { short: true })
    : null;

  /** Lo que conviene preguntar a su veterinario. */
  const careRow = (always?: boolean) =>
    animal.canEdit && care ? <CareRow animalId={animal.id} name={animal.name} pet={carePet(animal, records, conditions)} state={care} today={todayIso} always={always} /> : null;

  /** El Historial de un tipo, o un aviso si no hay nada. */
  const history = (kind?: HealthRecord["kind"], shown = kind ? [] : finished) => {
    const list = kind ? records.filter((record) => record.kind === kind) : records;
    return list.length + shown.length > 0 ? (
      <HistoryList records={list} treatments={shown} documented={documented} today={todayIso} />
    ) : (
      <p className={styles.note}>{health.history.emptyFiltered}</p>
    );
  };

  /** `null`: sin «Resumen», cuando lo de siempre ya está fuera de las pestañas. */
  const tabs = (summaryPanel: ReactNode | null) => (
    <HealthTabs
      initial={initialView(query.vista)}
      arrival={`${String(query.vista)}:${String(query.foto)}:${String(query.documento)}`}
      action={animal.canEdit ? <RegisterMenu animalId={animal.id} compact /> : undefined}
      care={
        gone ? null : active > 0 ? (
          <>
            {animal.canEdit ? conditionsRow : null}
            <SectionTitle>{health.activeTitle(active)}</SectionTitle>
            <ActiveCare treatments={treatments} today={todayIso} />
            {careRow(true)}
          </>
        ) : animal.canEdit ? (
          <>
            {conditionsRow}
            <AddCare animalId={animal.id} />
            {careRow(true)}
          </>
        ) : null
      }
      documents={
        animal.isTutor ? (
          <DocumentsTab
            animalId={animal.id}
            petName={animal.name}
            documents={documentViews(documents, usage, todayIso, timeZone, { records, treatments })}
            freshId={typeof query.documento === "string" ? query.documento : undefined}
            canEdit={animal.canKeep}
            report={animal.canEdit}
          />
        ) : (
          <p className={styles.note}>{documentTexts.readOnly}</p>
        )
      }
      photos={
        <PhotosTab
          animalId={animal.id}
          name={animal.name}
          sections={gallerySections(photos, facts, today, parseCivilDate(animal.deceasedOn) ?? today)}
          views={views}
          start={views.find((view) => view.id === query.foto)?.milestone ? "events" : "all"}
          arrival={String(query.foto)}
          canEdit={animal.canKeep}
          canAddDates={animal.canEdit}
        />
      }
      summary={summaryPanel}
      history={{
        todo: history(),
        ...(records.some((record) => record.kind === "visit") ? { consultas: history("visit") } : {}),
        vacunas: history("vaccine"),
        peso: history("weight"),
        notas: history("note"),
        ...(finished.length > 0 ? { tratamientos: <HistoryList records={[]} treatments={finished} documented={documented} today={todayIso} /> } : {}),
      }}
      emptyHistory={
        records.length + finished.length > 0 ? null : animal.canEdit ? (
          <div className={styles.emptyHistory}>
            <b>{health.history.emptyTitle(animal.name)}</b>
            {health.history.emptyText}
            <RegisterMenu animalId={animal.id} block={false} label={health.history.emptyAction} />
          </div>
        ) : (
          <p className={styles.note}>{health.history.emptyReadOnly}</p>
        )
      }
      ad={gone ? null : <AdSlot slot="petProfile" today={todayIso} slim />}
    />
  );

  const added = query.aviso === "alta" || query.aviso === "alta-sin-foto";
  const profile = (
    <>
    {added ? (
      <AddedNotice
        name={animal.name}
        photoFailed={query.aviso === "alta-sin-foto"}
        vaccineHref={animal.canEdit ? `/mis-mascotas/${animal.id}/registrar/vacuna` : undefined}
      />
    ) : null}
    {notice ? (
      <Alert tone={query.aviso === "guardado-sin-foto" ? "warning" : "success"} announce="polite">
        {notice}
      </Alert>
    ) : null}
    {gone ? (
      <div className={styles.archived}>
        <span>{getMessages().farewell.past.profileNotice(animal.name, themOf(animal))}</span>
        {animal.isTutor ? <RestoreButton animalId={animal.id} name={animal.name} size="sm" /> : null}
      </div>
    ) : null}
    <div className={`${styles.profile} ${appear}`}>
      <StickyColumn className={styles.side}>
        <PetPanel
          animal={animal}
          conditions={conditionsLine}
          age={age}
          back={
            gone
              ? { href: "/mis-mascotas/anteriores?ver=adoptados", label: getMessages().farewell.memory.back }
              : { href: "/mis-mascotas", label: t.back }
          }
        />
      </StickyColumn>
      <section aria-labelledby="health-title">
        <h2 id="health-title" className="visuallyHidden">
          {health.sections}
        </h2>
        {tabs(
          <>
            <VisitCards visits={visits} vets={vets} today={todayIso} />
            <ActiveCare treatments={treatments} today={todayIso} />
            <HealthSummaryCards
              animalId={animal.id}
              summary={summary}
              today={todayIso}
              canEdit={animal.canEdit}
              hideEmpty={active + visits.length > 0}
              vet={
                animal.canEdit ? (
                  <>
                    {careRow()}
                    <HabitualVet animalId={animal.id} vets={vets} pets={pets} />
                  </>
                ) : null
              }
            />
            {/* Lo que ya tiene anotado está siempre a la vista, en su panel. */}
            {animal.canEdit && !conditionsLine ? conditionsRow : null}
            {animal.canEdit ? <FarewellOptions animal={animal} /> : null}
          </>,
        )}
      </section>
    </div>
    </>
  );

  const questions = animal.canEdit ? (await visitQuestions(animal, timeZone)).questions : [];
  const aid = vaccineAid(animal, records);
  const placeholders = placeholderTitles(todayIso);

  return (
    <VetNames vets={vets}>
      <GalleryProvider
        key={animal.id}
        animalId={animal.id}
        name={animal.name}
        canEdit={animal.canKeep}
        photos={views}
        mainId={animal.photoPath?.split("/")[1] ?? null}
        today={todayIso}
        initialId={typeof query.foto === "string" ? query.foto : undefined}
      >
        <RecordWindow
          animalId={animal.id}
          name={animal.name}
          records={recordViews(records, {
            partyId,
            timeZone,
            documentsOf: (recordId) =>
              documents
                .filter((item) => item.recordId === recordId)
                .map((item) => documentView(item, todayIso, { records, treatments: [] })),
          })}
          today={todayIso}
          aid={aid}
          placeholders={placeholders}
          canEdit={animal.canEdit}
          documents={animal.isTutor ? (animal.canKeep ? "add" : "read") : "none"}
        >
          {animal.status === "deceased" ? (
            <Memory
              animal={animal}
              conditions={conditions}
              altar={altar}
              photos={views}
              notice={notice}
              lived={livedText(animal)}
              startEditing={query.altar === "1"}
              tabs={
                <section aria-labelledby="health-title">
                  <h2 id="health-title" className="visuallyHidden">
                    {health.sections}
                  </h2>
                  {tabs(null)}
                </section>
              }
            />
          ) : animal.canEdit ? (
            <RegisterWindow
              animalId={animal.id}
              name={animal.name}
              photoUrl={animal.photoUrl}
              today={todayIso}
              aid={aid}
              previousWeight={
                lastWeight?.weight
                  ? health.previousWeight(formatWeight(lastWeight.weight), formatRecordDate(lastWeight.occurredOn, "day", "short"))
                  : undefined
              }
              documents={{
                hasCard: documents.some((item) => item.kind === "vaccination_card"),
                links: linkOptions({ records, treatments }, ""),
                placeholders: placeholders,
              }}
              vets={vets}
              questions={questions}
              saved={records.length + visits.length}
            >
              {profile}
            </RegisterWindow>
          ) : (
            profile
          )}
        </RecordWindow>
      </GalleryProvider>
    </VetNames>
  );
}
