import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { ageFrom, parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { formatAge } from "@/features/animals/format-age";
import { formatBirth } from "@/features/animals/format-birth";
import { AppShell } from "@/features/shell/AppShell";
import { FutureCard } from "@/features/shell/FutureCard";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./page.module.css";

const t = getMessages().animalProfile;
const saved = getMessages().health.saved;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** A partir de este largo el nombre se corta a 2 líneas y se repite completo abajo. */
const LONG_NAME = 18;

/** Perfil básico de un animal (M-03). */
export default function AnimalProfilePage(props: PageProps<"/mis-mascotas/[id]">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<ProfileLoading />}>
        <Profile {...props} />
      </Suspense>
    </AppShell>
  );
}

/** Lo que llega con módulos futuros: no depende de los datos, se ve desde el primer momento. */
function Soon() {
  return (
    <div className={styles.soon}>
      <h2 className={styles.soonTitle}>{t.soonTitle}</h2>
      <ul role="list" className={styles.tiles}>
        <li className={styles.tile} data-tone="soon">
          <Icon name="calendar" className={styles.tileIcon} />
          <span className={styles.soonLabel}>{t.soonItems.vaccines}</span>
        </li>
        <li className={styles.tile} data-tone="soon">
          <Icon name="heart" className={styles.tileIcon} />
          <span className={styles.soonLabel}>{t.soonItems.health}</span>
        </li>
        <li className={styles.tile} data-tone="soon">
          <Icon name="pencil" className={styles.tileIcon} />
          <span className={styles.soonLabel}>{t.soonItems.notes}</span>
        </li>
      </ul>
      <FutureCard icon="calendar" {...t.nextCare} />
    </div>
  );
}

/** El perfil mientras llegan los datos (maqueta, sección 12). */
function ProfileLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.profile}>
      <div className={styles.hero}>
        <Skeleton className={styles.photo} />
        <div className={styles.heroBar}>
          <Link href="/mis-mascotas" className={styles.round} aria-label={t.back}>
            <Icon name="arrowLeft" />
          </Link>
        </div>
      </div>
      <div className={styles.info}>
        <div className={styles.nameCard}>
          <Skeleton className={styles.nameSkeleton} width="55%" />
        </div>
        <div className={styles.tiles}>
          {(["60%", "55%", "70%"] as const).map((width) => (
            <div key={width} className={styles.tile} data-tone="empty" data-loading="">
              <Skeleton shape="circle" onCard className={styles.tileIconSkeleton} />
              <Skeleton shape="line" onCard width={width} />
              <Skeleton shape="line" onCard width="70%" />
            </div>
          ))}
        </div>
        <Skeleton shape="pill" className={styles.buttonSkeleton} />
        <div className={styles.actions}>
          <Skeleton shape="pill" className={styles.buttonSkeleton} />
          <Skeleton shape="pill" className={styles.buttonSkeleton} />
        </div>
        <Soon />
      </div>
    </Loading>
  );
}

type Tile = { key: string; icon: IconName; label: string; value: string | null; addLabel: string; tone: string };

async function Profile({ params, searchParams }: PageProps<"/mis-mascotas/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}`);
  const [animal, timeZone, query] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id), searchParams]);
  if (!animal) notFound();

  const editHref = `/mis-mascotas/${animal.id}/editar` as const;
  const photoHref = `/mis-mascotas/${animal.id}/foto` as const;
  const notice = {
    guardado: t.saved,
    foto: t.photoSaved,
    "sin-foto": t.photoRemoved,
    vacuna: saved.vaccine,
    peso: saved.weight,
    nota: saved.note,
  }[String(query.aviso)];
  const birth = formatBirth(animal.birthDate, animal.birthDatePrecision);
  const today = todayIn(timeZone);
  const age = birth
    ? formatAge(ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today))
    : null;
  const long = animal.name.length > LONG_NAME;

  const pending: string[] = [
    birth ? null : t.pendingNames.birth,
    animal.sex ? null : t.pendingNames.sex,
    animal.sterilized ? null : t.pendingNames.sterilized,
  ].filter((item) => item !== null);

  const tiles: Tile[] = [
    { key: "age", icon: "cake", label: t.age, value: age, addLabel: t.addBirth, tone: "amber" },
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

  return (
    <div className={`${styles.profile} ${appear}`}>
      <div className={styles.hero}>
        <PetPhoto
          id={animal.id}
          name={animal.name}
          url={animal.photoUrl}
          alt={t.photoAlt(animal.name)}
          className={styles.photo}
        />
        <div className={styles.heroBar}>
          <Link href="/mis-mascotas" className={styles.round} aria-label={t.back}>
            <Icon name="arrowLeft" />
          </Link>
          {animal.canEdit ? (
            <Link href={editHref} className={styles.round} aria-label={t.edit}>
              <Icon name="pencil" />
            </Link>
          ) : null}
        </div>
      </div>

      <div className={styles.info}>
        <div className={styles.nameCard}>
          <h1 className={styles.name} data-long={long || undefined} title={long ? animal.name : undefined}>
            {animal.name}
          </h1>
          {pending.length > 0 && animal.canEdit ? (
            <p className={styles.pending}>
              <Icon name="warning" className={styles.pendingIcon} />
              <span>
                {t.pending(pending.length, pending.join(" y ").replace(/ y (?=.* y )/g, ", "))}{" "}
                <Link href={editHref}>{t.complete}</Link>
              </span>
            </p>
          ) : null}
        </div>

        {notice ? (
          <Alert tone="success" announce="polite">
            {notice}
          </Alert>
        ) : null}

        <section aria-labelledby="details-title" className={styles.details}>
          <h2 id="details-title" className="visuallyHidden">
            {t.detailsTitle}
          </h2>
          <dl className={styles.tiles}>
            {tiles.map((tile) => (
              <div key={tile.key} className={styles.tile} data-tone={tile.value ? tile.tone : "empty"}>
                <Icon name={tile.icon} className={styles.tileIcon} />
                <dt className={styles.tileLabel}>{tile.label}</dt>
                <dd className={styles.tileValue}>
                  {tile.value ??
                    (animal.canEdit ? (
                      <Link href={editHref} aria-label={tile.addLabel} className={styles.tileAdd}>
                        {t.add}
                      </Link>
                    ) : (
                      t.notRecorded
                    ))}
                </dd>
              </div>
            ))}
          </dl>
          <dl className={styles.rows}>
            {long ? (
              <div className={styles.row}>
                <dt>{t.fullName}</dt>
                <dd>{animal.name}</dd>
              </div>
            ) : null}
            {birth ? (
              <div className={styles.row}>
                <dt>{t.birth}</dt>
                <dd>{birth}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        {animal.canEdit ? <RegisterMenu animalId={animal.id} /> : null}

        {animal.canEdit ? (
          <div className={styles.actions}>
            <ButtonLink href={editHref} variant="secondary" block aria-label={t.edit}>
              <Icon name="pencil" />
              <span className={styles.short}>{t.editShort}</span>
              <span className={styles.long}>{t.edit}</span>
            </ButtonLink>
            <ButtonLink
              href={photoHref}
              variant="secondary"
              block
              aria-label={animal.photoUrl ? t.photoChange : t.photoAdd}
            >
              <Icon name="camera" />
              <span className={styles.short}>{t.photoShort}</span>
              <span className={styles.long}>{animal.photoUrl ? t.photoChange : t.photoAdd}</span>
            </ButtonLink>
          </div>
        ) : null}

        <Soon />

        {/* Publicidad al final del perfil (solo banner; nunca dentro de los datos). */}
        <AdSlot slot="petProfile" today={toIsoDate(today)} />
      </div>
    </div>
  );
}
