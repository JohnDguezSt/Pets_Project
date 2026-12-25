import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import {
  ageFrom,
  parseCivilDate,
  todayIn,
  toIsoDate,
} from "@/domain/animals/age";
import { breedKind } from "@/domain/animals/breed";
import { formatMicrochip } from "@/domain/animals/microchip";
import { AdSlot } from "@/features/ads/AdSlot";
import { AddedNotice } from "@/features/animals/AddedNotice";
import { CopyButton } from "@/features/animals/CopyButton";
import { factsOf } from "@/features/celebrations/model";
import { FarewellOptions } from "@/features/farewell/FarewellOptions";
import { Memory } from "@/features/farewell/Memory";
import { RestoreButton } from "@/features/farewell/RestoreButton";
import { themOf } from "@/features/farewell/them";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { GalleryProvider, PhotoCaption, PhotoCarousel, PhotoDots, PhotoStrip } from "@/features/gallery/Gallery";
import { PhotosTab } from "@/features/gallery/PhotosTab";
import { gallerySections, photoViews } from "@/features/gallery/views";
import { HealthSummaryCards, HistoryList } from "@/features/health/HealthParts";
import { formatRecordDate, formatWeight } from "@/features/health/format";
import { recordViews } from "@/features/health/record-view";
import { RecordWindow } from "@/features/health/RecordWindow";
import { HealthTabs, type View } from "@/features/health/HealthTabs";
import { ActiveCare, ActiveTreatmentsCard, FinishedCare } from "@/features/treatments/CareList";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { RegisterWindow } from "@/features/health/RegisterWindow";
import { summarize } from "@/features/health/summary";
import { DocumentsTab } from "@/features/documents/DocumentsTab";
import { linkOptions } from "@/features/documents/links";
import { documentView, documentViews, placeholderTitles } from "@/features/documents/views";
import { formatAge } from "@/features/animals/format-age";
import { formatBirth } from "@/features/animals/format-birth";
import { placeholderTone, speciesIcon } from "@/features/animals/species-icon";
import { AppShell } from "@/features/shell/AppShell";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { getMessages } from "@/i18n";
import { getAltar } from "@/server/altar";
import { type AnimalDetail, getMyAnimal, getMyPartyId, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getDocumentUsage, listDocuments } from "@/server/documents";
import { listPhotos } from "@/server/gallery";
import { type HealthRecord, listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";
import styles from "./page.module.css";

const t = getMessages().animalProfile;
const health = getMessages().health;
const saved = health.saved;
const documentTexts = getMessages().documents;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** A partir de este largo el nombre se corta a 2 líneas y se repite completo abajo. */
const LONG_NAME = 18;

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

/** Historial filtrado por tipo, o un aviso si no hay nada de ese tipo. */
function History({
  records,
  documented,
  kind,
  canEdit,
}: {
  records: HealthRecord[];
  /** Registros con algún documento adjunto. */
  documented: ReadonlySet<string>;
  kind?: HealthRecord["kind"];
  canEdit: boolean;
}) {
  const shown = kind ? records.filter((record) => record.kind === kind) : records;
  if (shown.length > 0) return <HistoryList records={shown} documented={documented} />;
  return <p className={styles.historyEmpty}>{records.length > 0 ? health.history.emptyFiltered : canEdit ? health.history.empty : health.history.emptyReadOnly}</p>;
}

/** Raza, microchip, señas y alergias; si no hay nada, una sola invitación a agregarlos. */
function Identity({ animal, editHref }: { animal: AnimalDetail; editHref: `/mis-mascotas/${string}/editar` }) {
  const breed = breedKind(animal.speciesSlug);
  if (!animal.breed && !animal.microchip && !animal.marks && !animal.alerts) {
    if (!animal.canEdit) return null;
    return (
      <Link href={editHref} className={styles.identityAdd}>
        <Icon name="plus" />
        <span>
          <b>{breed === "none" ? t.addIdentityNoBreed : t.addIdentity}</b>
          <span className={styles.identityHint}>{t.addIdentityHint(animal.name)}</span>
        </span>
        <Icon name="chevronRight" />
      </Link>
    );
  }
  return (
    <dl className={styles.identity}>
      {animal.breed ? (
        <div className={styles.identityItem} data-kind="breed">
          <Icon name="pawPrint" />
          <dt>{getMessages().animalForm.breedLabels[breed === "none" ? "either" : breed]}</dt>
          <dd>{animal.breed}</dd>
        </div>
      ) : null}
      {animal.microchip ? (
        <div className={styles.identityItem} data-kind="chip">
          <Icon name="shieldCheck" />
          <dt>{t.microchip}</dt>
          <dd className={styles.microchip}>{formatMicrochip(animal.microchip)}</dd>
          <dd className={styles.copy}>
            <CopyButton text={animal.microchip} />
          </dd>
        </div>
      ) : null}
      {animal.marks ? (
        <div className={styles.identityItem} data-wide="">
          <Icon name="search" />
          <dt>{t.marks}</dt>
          <dd className={styles.marks}>{animal.marks}</dd>
        </div>
      ) : null}
      {animal.alerts ? (
        <div className={styles.identityItem} data-wide="" data-kind="alerts">
          <Icon name="stethoscope" />
          <dt>{t.alerts}</dt>
          <dd className={styles.marks}>{animal.alerts}</dd>
        </div>
      ) : null}
    </dl>
  );
}

/** El perfil mientras llegan los datos (maqueta, sección 12). */
function ProfileLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.profile}>
      <div className={styles.side}>
        <div className={styles.card} data-loading="">
          <div className={styles.pictures}>
            <div className={styles.hero}>
              <Skeleton className={styles.photo} />
              <div className={styles.heroBar}>
                <Link href="/mis-mascotas" className={styles.round} aria-label={t.back}>
                  <Icon name="arrowLeft" />
                </Link>
              </div>
            </div>
          </div>
          <div className={styles.banner}>
            <div className={styles.nameCard}>
              <Skeleton className={styles.nameSkeleton} width="55%" />
            </div>
            <div className={styles.details}>
              <div className={styles.tiles}>
                {(["60%", "55%", "70%"] as const).map((width) => (
                  <div key={width} className={styles.tile} data-tone="empty" data-loading="">
                    <Skeleton shape="circle" onCard className={styles.tileIconSkeleton} />
                    <Skeleton shape="line" onCard width={width} />
                    <Skeleton shape="line" onCard width="70%" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.info}>
        <div className={styles.health}>
          <Skeleton shape="pill" className={styles.buttonSkeleton} />
          <Skeleton className={styles.cardSkeleton} />
          <Skeleton className={styles.cardSkeleton} />
        </div>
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

type Tile = {
  key: string;
  icon: IconName;
  label: string;
  value: string | null;
  addLabel?: string;
  tone: string;
};

async function Profile({
  params,
  searchParams,
}: PageProps<"/mis-mascotas/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}`);
  const [animal, timeZone, query, records, treatments, photos, documents, usage, partyId] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    searchParams,
    listHealthRecords(id),
    listTreatments(id),
    getMyTimeZone(user.id).then((zone) => listPhotos(id, zone)),
    listDocuments(id),
    getDocumentUsage(),
    getMyPartyId(user.id),
  ]);
  if (!animal) notFound();
  /** Falleció o fue adoptada: se consulta, pero ya no se registra. */
  const gone = animal.status !== "active";
  const altar = animal.status === "deceased" ? await getAltar(animal.id) : null;

  const editHref = `/mis-mascotas/${animal.id}/editar` as const;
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
  const birth = formatBirth(animal.birthDate, animal.birthDatePrecision);
  const today = todayIn(timeZone);
  const todayIso = toIsoDate(today);
  const facts = factsOf(animal);
  const views = photoViews(photos, animal.photoPath, animal.name, facts);
  // Lo que quedó activo sin tomas por venir ya no se muestra como vigente.
  const shownTreatments = gone
    ? treatments.map((item) => (item.status === "active" ? { ...item, status: "finished" as const } : item))
    : treatments;
  const finished = shownTreatments.some((item) => item.status !== "active");
  const documented = new Set(documents.flatMap((item) => item.recordId ?? []));
  const summary = summarize(records, todayIso);
  const { lastWeight } = summary;
  const age = birth
    ? formatAge(
        ageFrom(
          parseCivilDate(animal.birthDate),
          animal.birthDatePrecision,
          today,
        ),
      )
    : null;
  const long = animal.name.length > LONG_NAME;
  // En la tarjeta de escritorio el nombre se achica para no partir palabras.
  const longestWord = Math.max(...animal.name.split(/\s+/).map((word) => word.length));
  const fit = long || longestWord > 13 ? "sm" : longestWord > 8 ? "md" : "lg";
  const tone = placeholderTone(animal.id) % 2 === 0 ? "teal" : "amber";

  /** Sin raza, microchip, señas ni alergias. */
  const bare = !animal.breed && !animal.microchip && !animal.marks && !animal.alerts;
  const pending: string[] = [
    birth ? null : t.pendingNames.birth,
    animal.sex ? null : t.pendingNames.sex,
    animal.sterilized ? null : t.pendingNames.sterilized,
  ].filter((item) => item !== null);

  const tiles: Tile[] = [
    {
      key: "age",
      icon: "cake",
      label: t.age,
      value: age,
      addLabel: t.addBirth,
      tone: "amber",
    },
    {
      key: "sex",
      icon: "venusAndMars",
      label: t.sex,
      value: animal.sex ? t.sexValues[animal.sex] : null,
      addLabel: t.addSex,
      tone: "teal",
    },
    {
      key: "sterilized",
      icon: "shieldCheck",
      label: animal.sex === "female" ? t.sterilizedFemale : t.sterilized,
      value: animal.sterilized ? t.sterilizedValues[animal.sterilized] : null,
      addLabel: t.addSterilized,
      tone: "violet",
    },
  ];
  // En escritorio el nacimiento va junto a la edad.
  if (animal.birthDate && animal.birthDatePrecision) {
    tiles.splice(1, 0, {
      key: "birth",
      icon: "calendar",
      label: t.birth,
      value: formatRecordDate(animal.birthDate, animal.birthDatePrecision, "short"),
      tone: "plain",
    });
  }

  const tabs = (summaryPanel: ReactNode) => (
    <HealthTabs
      initial={initialView(query.vista)}
      arrival={`${String(query.vista)}:${String(query.foto)}:${String(query.documento)}`}
      hasRecords={records.length > 0 || finished}
      action={animal.canEdit ? <RegisterMenu animalId={animal.id} compact /> : undefined}
      sticky={animal.status !== "deceased"}
      care={
        gone ? null : <ActiveCare animalId={animal.id} treatments={treatments} today={todayIso} canEdit={animal.canEdit} />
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
          <p className={styles.historyEmpty}>{documentTexts.readOnly}</p>
        )
      }
      photos={
        <PhotosTab
          animalId={animal.id}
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
        todo: (
          <>
            {records.length > 0 || !finished ? <History records={records} documented={documented} canEdit={animal.canEdit} /> : null}
            <FinishedCare treatments={shownTreatments} today={todayIso} />
          </>
        ),
        vacunas: <History records={records} documented={documented} kind="vaccine" canEdit={animal.canEdit} />,
        peso: <History records={records} documented={documented} kind="weight" canEdit={animal.canEdit} />,
        notas: <History records={records} documented={documented} kind="note" canEdit={animal.canEdit} />,
        tratamientos: finished ? <FinishedCare treatments={shownTreatments} today={todayIso} /> : null,
      }}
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
    <div className={`${styles.profile} ${appear}`}>
      {/* Todo lo que es de la mascota: en escritorio, una tarjeta con su foto (maqueta del perfil). */}
      <StickyColumn className={styles.side}>
        <div className={styles.card} data-tone={tone}>
          <div className={styles.pictures}>
            <div className={styles.hero}>
              <PhotoCarousel className={styles.photo} />
              {views.length === 0 ? (
                <span className={styles.noPhoto} aria-hidden="true">
                  <Icon name={speciesIcon(animal.careGroup)} />
                </span>
              ) : null}
              <div className={styles.heroBar}>
                <Link
                  href={gone ? "/mis-mascotas/anteriores?ver=adoptados" : "/mis-mascotas"}
                  className={styles.round}
                  aria-label={gone ? getMessages().farewell.memory.back : t.back}
                >
                  <Icon name="arrowLeft" />
                </Link>
                {animal.canEdit ? (
                  <span className={styles.heroActions}>
                    <Link href={editHref} className={styles.round} aria-label={t.edit}>
                      <Icon name="pencil" />
                    </Link>
                    <AddPhoto animalId={animal.id} look="icon" className={styles.round} />
                  </span>
                ) : null}
              </div>
            </div>
            <PhotoDots />
          </div>

          <div className={styles.banner} data-plain={views.length === 0 || undefined}>
            <div className={styles.art} aria-hidden="true">
              <svg viewBox="0 0 400 44" preserveAspectRatio="none" className={styles.wave}>
                <path d="M0 26C70-6 150 2 220 20S350 40 400 10V44H0Z" />
              </svg>
              <span className={styles.blob} />
              <span className={styles.blob} />
              <Icon name={speciesIcon(animal.careGroup)} className={styles.drawing} />
            </div>
            <PhotoStrip />

            <div className={styles.nameCard}>
              <h1 className={styles.name} data-long={long || undefined} data-fit={fit} title={long ? animal.name : undefined}>
                {animal.name}
              </h1>
              {animal.breed ? (
                <p className={styles.breed}>{animal.breed}</p>
              ) : bare && animal.canEdit ? (
                <Link href={editHref} className={styles.breed}>
                  {breedKind(animal.speciesSlug) === "none" ? t.addIdentityNoBreed : t.addIdentity}
                </Link>
              ) : null}
              <PhotoCaption />
              {pending.length > 0 && animal.canEdit ? (
                <p className={styles.pending}>
                  <Icon name="warning" className={styles.pendingIcon} />
                  <span>
                    {t.pending(
                      pending.length,
                      pending.join(" y ").replace(/ y (?=.* y )/g, ", "),
                    )}{" "}
                    <Link href={editHref}>{t.complete}</Link>
                  </span>
                </p>
              ) : null}
            </div>

            <section aria-labelledby="details-title" className={styles.details}>
              <h2 id="details-title" className="visuallyHidden">
                {t.detailsTitle}
              </h2>
              <dl className={styles.tiles}>
                {tiles.map((tile) => (
                  <div
                    key={tile.key}
                    className={styles.tile}
                    data-tone={tile.value ? tile.tone : "empty"}
                    data-desktop-only={tile.key === "birth" || undefined}
                  >
                    <Icon name={tile.icon} className={styles.tileIcon} />
                    <dt className={styles.tileLabel}>{tile.label}</dt>
                    <dd className={styles.tileValue}>
                      {tile.value ??
                        (animal.canEdit ? (
                          <Link
                            href={editHref}
                            aria-label={tile.addLabel}
                            className={styles.tileAdd}
                          >
                            {t.add}
                          </Link>
                        ) : (
                          t.notRecorded
                        ))}
                    </dd>
                  </div>
                ))}
              </dl>
              <Identity animal={animal} editHref={editHref} />
              <dl className={styles.rows}>
                {long ? (
                  <div className={styles.row}>
                    <dt>{t.fullName}</dt>
                    <dd>{animal.name}</dd>
                  </div>
                ) : null}
                {birth ? (
                  <div className={styles.row} data-mobile-only="">
                    <dt>{t.birth}</dt>
                    <dd>{birth}</dd>
                  </div>
                ) : null}
              </dl>
            </section>

            {animal.canEdit ? (
              <div className={styles.cardActions}>
                <ButtonLink href={editHref} variant="secondary" size="sm" aria-label={t.edit}>
                  <Icon name="pencil" />
                  {t.editShort}
                </ButtonLink>
                <AddPhoto animalId={animal.id} look="name" />
              </div>
            ) : null}
          </div>
        </div>
      </StickyColumn>

      <div className={styles.info}>
        {notice ? (
          <div className={styles.notice}>
            <Alert tone={query.aviso === "guardado-sin-foto" ? "warning" : "success"} announce="polite">
              {notice}
            </Alert>
          </div>
        ) : null}

        {gone ? (
          <div className={styles.archived}>
            <span>{getMessages().farewell.past.profileNotice(animal.name, themOf(animal))}</span>
            {animal.isTutor ? <RestoreButton animalId={animal.id} size="sm" /> : null}
          </div>
        ) : null}

        <section aria-labelledby="health-title" className={styles.health}>
          <h2 id="health-title" className="visuallyHidden">
            {health.summary.title}
          </h2>
          {tabs(
            <>
              <ActiveTreatmentsCard treatments={treatments} today={todayIso} quiet />
              <HealthSummaryCards
                animalId={animal.id}
                summary={summary}
                today={todayIso}
                canEdit={animal.canEdit}
                hideEmpty={treatments.some((item) => item.status === "active")}
                hasTreatment={treatments.some((item) => item.status === "active")}
              />
              {animal.canEdit ? (
                <FarewellOptions look="link" animal={animal} />
              ) : null}
            </>,
          )}
        </section>

        {/* Publicidad: al final, chica. */}
        {gone ? null : <AdSlot slot="petProfile" today={todayIso} slim className={styles.ad} />}
      </div>
    </div>
    </>
  );

  const suggestions = health.vaccineSuggestions[animal.careGroup] ?? health.vaccineSuggestions.otros ?? [];
  const placeholders = placeholderTitles(todayIso);

  return (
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
        suggestions={suggestions}
        placeholders={placeholders}
        canEdit={animal.canEdit}
        documents={animal.isTutor ? (animal.canKeep ? "add" : "read") : "none"}
      >
        {animal.status === "deceased" ? (
          <Memory
            animal={animal}
            altar={altar}
            photos={views}
            notice={notice}
            altarRemoved={query.aviso === "sin-altar"}
            identity={<Identity animal={{ ...animal, breed: null }} editHref={editHref} />}
            tabs={tabs}
          />
        ) : animal.canEdit ? (
          <RegisterWindow
            animalId={animal.id}
            name={animal.name}
            today={todayIso}
            suggestions={suggestions}
            previousWeight={
              lastWeight?.weight
                ? health.previousWeight(formatWeight(lastWeight.weight), formatRecordDate(lastWeight.occurredOn, "day"))
                : undefined
            }
            documents={{
              hasCard: documents.some((item) => item.kind === "vaccination_card"),
              links: linkOptions({ records, treatments }, ""),
              placeholders: placeholders,
            }}
            saved={records.length}
          >
            {profile}
          </RegisterWindow>
        ) : (
          profile
        )}
      </RecordWindow>
    </GalleryProvider>
  );
}
