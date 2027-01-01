import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { Alert, appear, Loading, Skeleton } from "@/design-system/patterns";
import {
  ageFrom,
  parseCivilDate,
  todayIn,
  toIsoDate,
} from "@/domain/animals/age";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { AdSlot } from "@/features/ads/AdSlot";
import { SHOW_HOUSE_AD } from "@/features/ads/campaigns";
import { loadReminders } from "@/features/agenda/load";
import { AddedNotice } from "@/features/animals/AddedNotice";
import { visitQuestions } from "@/features/care/visit-questions";
import { ConditionsRow } from "@/features/conditions/ConditionsRow";
import { factsOf } from "@/features/celebrations/model";
import { DailyTab } from "@/features/diary/DailyTab";
import { diaryPet } from "@/features/diary/diary-pet";
import { DiaryWindow } from "@/features/diary/DiaryWindow";
import { entryView } from "@/features/diary/entry-view";
import { isFoodAllergy } from "@/domain/feeding/feeding";
import { PlateDay } from "@/features/feeding/PlateDay";
import { PlateWindow } from "@/features/feeding/PlateWindow";
import { RoutinesDay } from "@/features/routines/RoutinesDay";
import { RoutineWindow } from "@/features/routines/RoutineWindow";
import { routineView } from "@/features/routines/routine-view";
import { localParts } from "@/features/treatments/format";
import { FarewellOptions } from "@/features/farewell/FarewellOptions";
import { livedText } from "@/features/farewell/lived";
import { Memory } from "@/features/farewell/Memory";
import { RestoreButton } from "@/features/farewell/RestoreButton";
import { themOf } from "@/features/farewell/them";
import { GalleryProvider } from "@/features/gallery/Gallery";
import { PhotosTab } from "@/features/gallery/PhotosTab";
import { gallerySections, photoViews } from "@/features/gallery/views";
import { CareSpot } from "@/features/health/CareArt";
import { HealthSummaryCards, HistoryList, SectionTitle } from "@/features/health/HealthParts";
import { recordViews } from "@/features/health/record-view";
import { Protection } from "@/features/health/Protection";
import { RecordWindow } from "@/features/health/RecordWindow";
import { HealthTabs, type View } from "@/features/health/HealthTabs";
import { ActiveCare, AddCare } from "@/features/treatments/CareList";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { RegisterWindow } from "@/features/health/RegisterWindow";
import { pastWeights, summarize } from "@/features/health/summary";
import { DocumentsTab } from "@/features/documents/DocumentsTab";
import { linkOptions } from "@/features/documents/links";
import { documentView, documentViews, placeholderTitles } from "@/features/documents/views";
import { formatAge } from "@/features/animals/format-age";
import { PetReminders } from "@/features/home/AfterList";
import { NextEmpty, NextLoading } from "@/features/home/NextEmpty";
import { zonedToUtc } from "@/features/agenda/zoned";
import { nextUp } from "@/features/home/next-up";
import { NextUp } from "@/features/home/NextUp";
import { loadRecentCare } from "@/features/home/recent";
import { SideAd } from "@/features/home/SideAd";
import { RegisterButton } from "@/features/register/RegisterActions";
import { AppShell } from "@/features/shell/AppShell";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { carePet } from "@/features/care/care-pet";
import { CareRow } from "@/features/care/CareRow";
import { HabitualVet } from "@/features/vets/HabitualVet";
import { vaccineAid } from "@/features/health/vaccine-aid";
import { VetNames } from "@/features/vets/VetField";
import { vetPets } from "@/features/vets/vet-view";
import { walkView } from "@/features/walks/walk-view";
import { getMessages } from "@/i18n";
import { getAltar } from "@/server/altar";
import { listEmergencyContacts } from "@/server/contacts";
import { getMyAnimal, getMyPartyId, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getCareState } from "@/server/care";
import { listConditions } from "@/server/conditions";
import { listDiary } from "@/server/diary";
import { listFeeding, listMealMarks } from "@/server/feeding";
import { getDocumentUsage, listDocuments } from "@/server/documents";
import { listMyAppointments } from "@/server/appointments";
import { listPhotos } from "@/server/gallery";
import { type HealthRecord, listHealthRecords } from "@/server/health";
import { listMyTutorAnimalIds } from "@/server/agenda";
import { listRoutines } from "@/server/routines";
import { listWalks } from "@/server/walks";
import { listTreatments } from "@/server/treatments";
import { listMyVeterinarians } from "@/server/veterinarians";
import { CharacterGroup, type Stage } from "@/features/characters/CharacterGroup";
import { characterOf } from "@/features/characters/character";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import styles from "./page.module.css";
import { PetFacts } from "./PetFacts";
import { PetHero, PetHeroLoading } from "./PetHero";

const t = getMessages().animalProfile;
const home = getMessages().home.next;
const health = getMessages().health;
const saved = health.saved;
const documentTexts = getMessages().documents;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Lo de hoy y los días pasados que caben en «Día a día». */
const DIARY_DAYS = 4;

/** Lo que viene, en el Resumen; con más, el resto está en la Agenda. */
const ROWS = 5;

/** El perfil de una mascota (maqueta limpia, 28 dic 2026). */
export default function AnimalProfilePage(
  props: PageProps<"/mis-mascotas/[id]">,
) {
  return (
    <AppShell
      current="pets"
      tabBar
      backdrop={
        <Suspense>
          <ProfileSky params={props.params} />
        </Suspense>
      }
      sideNote={
        <Suspense>
          <ProfileSideAd params={props.params} />
        </Suspense>
      }
    >
      <Suspense fallback={<ProfileLoading />}>
        <Profile {...props} />
      </Suspense>
    </AppShell>
  );
}

/** El cielo de Inicio, en tableta y computadora; el recuerdo de quien ya no está no lo lleva. */
async function ProfileSky({ params }: Pick<PageProps<"/mis-mascotas/[id]">, "params">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}`);
  return (await getMyAnimal(id))?.status === "active" ? (
    <>
      <HomeSky place="profile" />
      <SkyClock />
    </>
  ) : null;
}

/** El anuncio, debajo del menú si cabe; nunca con quien ya no está. */
async function ProfileSideAd({ params }: Pick<PageProps<"/mis-mascotas/[id]">, "params">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}`);
  return (await getMyAnimal(id))?.status === "active" ? <SideAd slot="petProfile" /> : null;
}

/** El perfil mientras llegan los datos. */
function ProfileLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.profile}>
      <PetHeroLoading />
      <div className={styles.content}>
        <div className={styles.next}>
          <div className={styles.character} />
          <NextLoading />
        </div>
        <div className={styles.tabs}>
          <Skeleton className={styles.tabsLoading} />
          <Skeleton className={styles.rowLoading} />
          <Skeleton className={styles.rowLoading} />
        </div>
      </div>
      {SHOW_HOUSE_AD ? <Skeleton className={`${styles.ad} ${styles.rowLoading}`} /> : null}
    </Loading>
  );
}

/** Su personaje, asomado sobre «Lo que sigue» (en celular no sale). */
const stages = [
  { size: "tablet", width: 180, height: 150, most: 1, air: 4 },
  { size: "desktop", width: 210, height: 172, most: 1, air: 4 },
] as const satisfies readonly Stage[];

const VIEWS: Record<string, View> = {
  dia: "daily",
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
  const [animal, timeZone, query, records, treatments, photos, documents, usage, partyId, vets, animals, allVisits, care, conditions, reminders, contacts, diary, foods, marks, allRoutines, tutorOf, walks] = await Promise.all([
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
    loadReminders(user.id),
    listEmergencyContacts(id),
    listDiary(id, { limit: DIARY_DAYS }),
    listFeeding(id),
    getMyTimeZone(user.id).then((zone) => listMealMarks(id, toIsoDate(todayIn(zone)))),
    getMyTimeZone(user.id).then(listRoutines),
    listMyTutorAnimalIds(),
    getMyTimeZone(user.id).then((zone) => listWalks(id, new Date(zonedToUtc(toIsoDate(todayIn(zone)), "00:00", zone)))),
  ]);
  if (!animal) notFound();
  const pets = vetPets(animals);
  const visits = allVisits.filter((visit) => visit.animalId === animal.id);
  /** Falleció o fue adoptada: se consulta, pero ya no se registra. */
  const gone = animal.status !== "active";
  const altar = animal.status === "deceased" ? await getAltar(animal.id) : null;

  const notice = {
    guardado: t.saved,
    foto: t.photoSaved,
    fotos: t.photosSaved,
    "sin-foto": t.photoRemoved,
    vacuna: saved.vaccine,
    desparasitar: saved.parasite,
    peso: saved.weight,
    nota: saved.note,
    documento: documentTexts.saved,
    "documento-cambios": documentTexts.updated,
    cartilla: documentTexts.sheetsSaved,
  }[String(query.aviso)];
  // Falta algo por hacer: se queda a la vista.
  const pending = query.aviso === "guardado-sin-foto" ? t.savedNoPhoto : null;
  const today = todayIn(timeZone);
  const todayIso = toIsoDate(today);
  const facts = factsOf(animal);
  const views = photoViews(photos, animal.photoPath, animal.name, facts);
  // Lo que quedó activo sin tomas por venir ya no se muestra como vigente.
  const shownTreatments = gone
    ? treatments.map((item) => (item.status === "active" ? { ...item, status: "finished" as const } : item))
    : treatments;
  const finished = shownTreatments.filter((item) => item.status !== "active");
  const conditionsRow = <ConditionsRow animal={animal} conditions={conditions} />;
  const active = treatments.filter((item) => item.status === "active").length;
  const documented = new Set(documents.flatMap((item) => item.recordId ?? []));
  const summary = summarize(records);
  const entries = diary.map((entry) => entryView(entry, { timeZone, today: todayIso, sex: animal.sex }));
  /** Lo que come ahora, y lo que ya no: de quien ya no está, todo. */
  const plan = foods.find((food) => !food.endedOn) ?? null;
  const pastFoods = gone ? foods : foods.filter((food) => food.endedOn);
  const allergies = conditions.filter((item) => item.kind === "allergy" && !item.resolved && isFoodAllergy(item.name)).map((item) => item.name);
  const plate =
    !gone && (animal.canEdit || plan) ? (
      <PlateDay
        pet={diaryPet(animal)}
        plan={plan}
        marks={marks}
        avoid={[...new Set([...allergies, ...(plan?.avoid ?? [])])]}
        now={localParts(new Date(), timeZone).time}
      />
    ) : null;
  const routines = gone ? [] : allRoutines.filter((routine) => routine.animalIds.includes(animal.id)).map((routine) => routineView(routine, todayIso));
  const routinePet = (item: Parameters<typeof diaryPet>[0] & { photoUrl: string | null }) => ({ ...diaryPet(item), photoUrl: item.photoUrl });
  const age = animal.birthDatePrecision
    ? formatAge(ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today), { short: true })
    : null;

  // Los mismos avisos de Inicio y la Agenda, solo los suyos: también lo atrasado.
  const own = { ...reminders, reminders: reminders.reminders.filter((item) => item.animalId === animal.id) };
  const { next, after } = nextUp(own.reminders);
  const [last] =
    gone || next ? [] : await loadRecentCare({ timeZone, today: todayIso, animals: [animal], limit: 1, animalId: animal.id });
  const registerAnimals = [{ id: animal.id, name: animal.name, photoUrl: animal.photoUrl }];

  /** Lo que conviene preguntar a su veterinario. */
  const careRow = (always?: boolean) =>
    animal.canEdit && care ? <CareRow animalId={animal.id} name={animal.name} pet={carePet(animal, records, conditions)} state={care} today={todayIso} always={always} /> : null;

  /** De qué está protegida contra parásitos. */
  const protection = <Protection animalId={animal.id} species={animal.speciesSlug} records={records} care={care} canEdit={animal.canEdit} today={todayIso} />;

  /** El Historial de un tipo, o un aviso si no hay nada. */
  const history = (kind?: HealthRecord["kind"]) => {
    const list = kind ? records.filter((record) => record.kind === kind) : records;
    const [shown, eaten] = kind ? [[], []] : [finished, pastFoods];
    return list.length + shown.length + eaten.length > 0 ? (
      <HistoryList animalId={animal.id} records={list} treatments={shown} foods={eaten} canEdit={animal.canEdit} documented={documented} today={todayIso} />
    ) : (
      <p className={styles.note}>{health.history.emptyFiltered}</p>
    );
  };

  /** `null`: sin «Resumen», cuando lo de siempre ya está fuera de las pestañas. */
  const tabs = (summaryPanel: ReactNode | null) => (
    <HealthTabs
      initial={initialView(query.vista)}
      arrival={`${String(query.vista)}:${String(query.foto)}:${String(query.documento)}`}
      care={
        gone ? null : active > 0 ? (
          <>
            {animal.canEdit ? conditionsRow : null}
            <SectionTitle>{health.activeTitle(active)}</SectionTitle>
            <ActiveCare treatments={treatments} today={todayIso} />
            {protection}
            {careRow(true)}
          </>
        ) : animal.canEdit ? (
          <>
            {conditionsRow}
            <AddCare animalId={animal.id} />
            {protection}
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
      daily={
        plate || routines.length > 0 || entries.length > 0 ? (
          <DailyTab pet={diaryPet(animal)} entries={entries} today={todayIso} hasNotes={records.some((record) => record.kind === "note")} plate={plate} routines={gone ? null : <RoutinesDay careGroup={animal.careGroup} routines={routines} walks={walks.map((walk) => walkView(walk, animals.map(diaryPet)))} />} />
        ) : null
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
        ...(records.some((record) => record.kind === "parasite") ? { parasitos: history("parasite") } : {}),
        peso: history("weight"),
        ...(pastFoods.length > 0
          ? { comida: <HistoryList animalId={animal.id} records={[]} treatments={[]} foods={pastFoods} canEdit={animal.canEdit} documented={documented} today={todayIso} /> }
          : {}),
        notas: history("note"),
        ...(finished.length > 0 ? { tratamientos: <HistoryList animalId={animal.id} records={[]} treatments={finished} documented={documented} today={todayIso} /> } : {}),
      }}
      emptyHistory={
        records.length + finished.length + pastFoods.length > 0 ? null : animal.canEdit ? (
          <div className={styles.emptyHistory}>
            <CareSpot kind="report" />
            <b>{health.history.emptyTitle(animal.name)}</b>
            {health.history.emptyText}
            <RegisterMenu label={health.history.emptyAction} />
          </div>
        ) : (
          <p className={styles.note}>{health.history.emptyReadOnly}</p>
        )
      }
    />
  );

  const character = characterOf(animal);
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
    {pending ? (
      <Alert tone="warning" announce="polite">
        {pending}
      </Alert>
    ) : null}
    {gone ? (
      <div className={styles.archived}>
        <span>{getMessages().farewell.past.profileNotice(animal.name, themOf(animal))}</span>
        {animal.isTutor ? <RestoreButton variant="neutral" animalId={animal.id} name={animal.name} size="sm" /> : null}
      </div>
    ) : null}
    <div className={`${styles.profile} ${appear}`}>
      <StickyColumn className={styles.side}>
        <PetHero
          animal={animal}
          age={age}
          back={
            gone
              ? { href: "/mis-mascotas/anteriores?ver=adoptados", label: getMessages().farewell.memory.back }
              : { href: "/mis-mascotas", label: t.back }
          }
        />
        <PetFacts animal={animal} contacts={gone ? [] : contacts} />
      </StickyColumn>
      <div className={styles.content}>
        {gone ? null : (
          <div className={styles.next}>
            <div key={character} className={styles.character} aria-hidden="true">
              {character ? <CharacterGroup cast={[{ name: animal.name, character }]} stages={stages} /> : null}
            </div>
            <NextUp own item={next} data={own}>
              {last ? (
                <NextEmpty title={home.allDone} icon="check" action={animal.canEdit ? <RegisterButton look="neutral" animals={registerAnimals} /> : null}>
                  {home.last} {last.kind ? `${last.kind} · ` : null}
              <b>{last.title}</b>
                  {last.sentence}
                </NextEmpty>
              ) : (
                <NextEmpty
                  title={home.firstCare}
                  icon="heart"
                  art="vaccine"
                  action={animal.canEdit ? <RegisterButton look="next" animals={registerAnimals} /> : null}
                >
                  {animal.canEdit ? home.firstCareText : health.summary.emptyReadOnly}
                </NextEmpty>
              )}
            </NextUp>
          </div>
        )}
        <section aria-labelledby="health-title" className={styles.tabs}>
          <h2 id="health-title" className="visuallyHidden">
            {health.sections}
          </h2>
          {tabs(
            <HealthSummaryCards
              animalId={animal.id}
              summary={summary}
              canEdit={animal.canEdit}
              hideEmpty={next !== null}
              next={
                <>
                  <PetReminders items={after.slice(0, ROWS)} data={own} />
                  {after.length > ROWS ? (
                    <Link href="/agenda" className={styles.more}>
                      {getMessages().home.after.seeAll(after.length + 1)}
                    </Link>
                  ) : null}
                  {careRow()}
                  {animal.canEdit ? conditionsRow : null}
                </>
              }
              aside={
                animal.canEdit ? (
                  <>
                    <HabitualVet animalId={animal.id} vets={vets} pets={pets} />
                    <FarewellOptions animal={animal} />
                  </>
                ) : null
              }
            />,
          )}
        </section>
      </div>
      {gone ? null : (
        <div className={styles.ad}>
          <AdSlot slot="petProfile" today={todayIso} quiet />
        </div>
      )}
    </div>
    </>
  );

  const questions = animal.canEdit ? (await visitQuestions(animal, timeZone)).questions : [];
  const aid = vaccineAid(animal, records, care);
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
          records={recordViews(records, { species: animal.speciesSlug,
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
              pending={pending}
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
              pastWeights={pastWeights(records)}
              documents={{
                hasCard: documents.some((item) => item.kind === "vaccination_card"),
                links: linkOptions({ records, treatments }, ""),
                placeholders: placeholders,
              }}
              vets={vets}
              questions={questions}
              active={treatments.filter((item) => item.status === "active").map(({ id, medication }) => ({ id, medication }))}
              saved={records.length + visits.length + treatments.length}
            >
              <DiaryWindow pet={diaryPet(animal)} today={todayIso}>
                <PlateWindow
                  pet={diaryPet(animal)}
                  plan={plan}
                  allergies={allergies}
                  today={todayIso}
                  arrival={query.plato === "1" ? new Date().toISOString() : null}
                >
                  <RoutineWindow
                    pet={routinePet(animal)}
                    pets={animals.filter((item) => tutorOf.has(item.id)).map(routinePet)}
                    today={todayIso}
                    arrival={query.rutina === "1" ? new Date().toISOString() : null}
                  >
                    {profile}
                  </RoutineWindow>
                </PlateWindow>
              </DiaryWindow>
            </RegisterWindow>
          ) : (
            profile
          )}
        </RecordWindow>
      </GalleryProvider>
      <ArrivalToast message={notice} value={query.aviso} />
    </VetNames>
  );
}
