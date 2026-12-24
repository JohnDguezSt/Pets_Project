import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Blob, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { ageFrom, parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { SHOW_HOUSE_AD, slotShown } from "@/features/ads/campaigns";
import { formatAge } from "@/features/animals/format-age";
import { Celebrations } from "@/features/celebrations/Celebrations";
import { listAnniversaries } from "@/features/farewell/anniversaries";
import { HeartCard } from "@/features/farewell/PastCard";
import { listCelebrations } from "@/features/celebrations/list";
import { NextCare, NextCareLoading } from "@/features/health/NextCare";
import { upcomingVaccines } from "@/features/health/summary";
import { QuickActions } from "@/features/home/QuickActions";
import { QuickActionsLoading } from "@/features/home/QuickActionsCard";
import { FutureCard } from "@/features/shell/FutureCard";
import { AppShell } from "@/features/shell/AppShell";
import { Carousel } from "@/features/shell/Carousel";
import { ShellHeader } from "@/features/shell/ShellHeader";
import { getMessages } from "@/i18n";
import { getMyDisplayName, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listMyActiveVaccines } from "@/server/health";
import { listAgendaDoses } from "@/server/agenda";
import { zonedToUtc } from "@/features/agenda/zoned";
import { addDays } from "@/features/treatments/schemas";
import { formatDose, formatTime, localParts } from "@/features/treatments/format";
import styles from "./page.module.css";

/**
 * Inicio con sesión: el resumen (opción B: lo futuro marcado). Sin sesión,
 * el proxy sirve la bienvenida (src/app/bienvenida) en esta misma dirección.
 * La estructura se ve al instante y lo de la cuenta llega después (maqueta, sección 12).
 */
export default function HomePage() {
  return (
    <AppShell current="home" tabBar>
      <Suspense fallback={<DashboardLoading />}>
        <Dashboard />
      </Suspense>
    </AppShell>
  );
}

/** Tarjeta «Registrar mascota»: no depende de los datos. */
function Hero({ mobileHidden }: { mobileHidden: boolean }) {
  const t = getMessages().home;
  return (
    <section className={styles.hero} data-mobile-hidden={mobileHidden || undefined} aria-labelledby="hero-title">
      <div className={styles.heroArt} aria-hidden="true">
        <Blob tone="amber" shape={1} className={styles.heroBlobAmber} />
        <Blob tone="teal" shape={2} className={styles.heroBlobTeal} />
        <span className={`${styles.artCircle} ${styles.heroLg}`}>
          <Icon name="dog" />
        </span>
        <span className={`${styles.artCircle} ${styles.heroSm}`}>
          <Icon name="cat" />
        </span>
      </div>
      <div className={styles.heroText}>
        <h2 id="hero-title" className={styles.heroTitle}>
          {t.heroTitle}
        </h2>
        <p className={styles.secondary}>{t.heroText}</p>
        <ButtonLink href="/mis-mascotas/nueva" className={styles.heroButton}>
          {getMessages().myPets.add}
          <Icon name="arrowRight" />
        </ButtonLink>
      </div>
    </section>
  );
}

/** Encabezado de la tarjeta «Mis mascotas» con «Ver todas». */
function PetsHead() {
  const t = getMessages().home;
  return (
    <div className={styles.panelHead}>
      <Icon name="pawPrint" className={styles.panelIcon} />
      <h2 id="pets-title" className={styles.panelTitle}>
        {getMessages().myPets.title}
      </h2>
      <Link href="/mis-mascotas" className={styles.seeAll}>
        {t.seeAll}
        <Icon name="arrowRight" />
      </Link>
    </div>
  );
}

/** «Agregar mascota» al final de la tarjeta (tableta y escritorio; en móvil, si caben). */
function AddPetItem({ desktopOnly }: { desktopOnly: boolean }) {
  return (
    <li data-desktop-only={desktopOnly || undefined}>
      <Link href="/mis-mascotas/nueva" className={styles.miniAdd}>
        <span className={styles.miniAddIcon}>
          <Icon name="plus" />
        </span>
        {getMessages().home.addPet}
      </Link>
    </li>
  );
}

const tips = { icon: "lightbulb" as const, ...getMessages().home.tips };

/**
 * Inicio mientras llegan los datos: saludo, mascotas y banners en esqueleto;
 * lo demás ya está. Los banners ocupan su lugar si existe el anuncio propio
 * (si no, la página real decide).
 */
function DashboardLoading() {
  const t = getMessages();
  const banners = SHOW_HOUSE_AD;
  return (
    <>
      <ShellHeader title={<Skeleton className={styles.greetingSkeleton} />} subtitle={t.home.subtitle} />
      <div className={styles.grid}>
        {banners ? (
          <div className={styles.topBanner}>
            <Skeleton className={styles.bannerSkeleton} />
          </div>
        ) : null}
        <Hero mobileHidden={banners} />
        <section className={styles.panel} aria-labelledby="pets-title">
          <PetsHead />
          <Loading label={t.ui.loadingPets}>
            <ul role="list" className={styles.mini}>
              {(["70%", "60%", "75%"] as const).map((width) => (
                <li key={width} aria-hidden="true">
                  <span className={styles.miniCard}>
                    <Skeleton className={styles.miniPhoto} />
                    <span className={styles.miniBodySkeleton}>
                      <Skeleton shape="line" onCard width={width} />
                      <Skeleton shape="line" onCard width="40%" className={styles.miniMetaSkeleton} />
                    </span>
                  </span>
                </li>
              ))}
              <AddPetItem desktopOnly />
            </ul>
          </Loading>
        </section>
        <QuickActionsLoading className={styles.quickActions} />
        <NextCareLoading className={styles.nextCare} />
        {banners ? (
          <div className={styles.sideBanner}>
            <Skeleton className={styles.bannerSkeleton} />
          </div>
        ) : null}
        {banners ? (
          <div className={styles.sideBanner}>
            <Skeleton className={styles.bannerSkeleton} />
          </div>
        ) : null}
        <FutureCard {...tips} className={banners ? `${styles.future} ${styles.futureWide}` : styles.future} />
      </div>
    </>
  );
}

async function Dashboard() {
  const t = getMessages().home;
  const user = await requireUser("/");
  const [name, animals, timeZone, vaccines] = await Promise.all([
    getMyDisplayName(user.id),
    listMyAnimals(),
    getMyTimeZone(user.id),
    listMyActiveVaccines(),
  ]);
  const today = todayIn(timeZone);
  const date = toIsoDate(today);
  const upcoming = upcomingVaccines(vaccines, date);
  const [celebrations, anniversaries] = await Promise.all([listCelebrations(animals, today), listAnniversaries(user.id, today)]);
  // Tomas pendientes de hoy (tratamientos activos), para «Próximos cuidados».
  const now = new Date().toISOString();
  const doses = (await listAgendaDoses(zonedToUtc(date, "00:00", timeZone), zonedToUtc(addDays(date, 1), "00:00", timeZone)))
    .filter((dose) => dose.status === "pending" && dose.treatmentActive && !dose.extra)
    .map((dose) => ({
      id: dose.id,
      animalId: dose.animalId,
      medication: dose.medication,
      dose: formatDose(dose.doseAmount, dose.doseUnit, dose.doseUnitOther),
      time: formatTime(localParts(dose.scheduledAt, timeZone).time),
      late: dose.scheduledAt < now,
    }));
  // Banners (maqueta, sección 9): en móvil, uno arriba en lugar de la bienvenida;
  // en escritorio vuelve la bienvenida y van dos: a la derecha y abajo a la izquierda.
  const top = slotShown("homeTop", date);
  const side1 = slotShown("homeSide1", date);
  const side2 = slotShown("homeSide2", date);

  return (
    <>
      <ShellHeader title={name ? t.greetingName(name) : t.greeting} subtitle={t.subtitle} />
      <div className={`${styles.grid} ${appear}`}>
        {/* Cumpleaños de hoy: lo primero (maqueta de cumpleaños). */}
        <Celebrations items={celebrations} cards className={styles.celebrations} />
        {/* Aniversario de quien falleció, solo si lo pidió en Avisos: una tarjeta sobria. */}
        {anniversaries.map(({ id, name, years }) => (
          <HeartCard
            key={id}
            href={`/mis-mascotas/${id}`}
            title={getMessages().farewell.anniversary.title(name, years)}
            text={getMessages().farewell.anniversary.text}
            className={styles.celebrations}
          />
        ))}
        {top ? <AdSlot slot="homeTop" today={date} className={styles.topBanner} /> : null}
        <Hero mobileHidden={top} />

        <section className={styles.panel} aria-labelledby="pets-title">
          <PetsHead />
          {/* Móvil: carrusel con las primeras 5 y puntos. Tableta y escritorio: las primeras 3 y «Agregar». */}
          <Carousel label={t.carousel} className={`${styles.mini} enterList`}>
            {animals.slice(0, 5).map((animal, index) => {
              const age = ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today);
              const tag = celebrations.find((item) => item.animalId === animal.id)?.tag;
              return (
                <li key={animal.id} data-mobile-only={index >= 3 || undefined}>
                  <Link href={`/mis-mascotas/${animal.id}`} className={styles.miniCard}>
                    <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.miniPhoto} />
                    {tag ? (
                      <span className={styles.miniTag}>
                        <Icon name="cake" size="sm" />
                        {tag}
                      </span>
                    ) : null}
                    <span className={styles.miniBody}>
                      <span className={styles.miniName} title={animal.name}>
                        {animal.name}
                      </span>
                      {/* Sin especie: la foto ya lo dice. Edad solo en años para que quepa. */}
                      {age.kind === "unknown" ? null : (
                        <span className={styles.miniMeta}>{formatAge(age, { short: true })}</span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
            {animals.length > 5 ? (
              <li data-mobile-only>
                <Link href="/mis-mascotas" className={styles.miniAdd}>
                  <span className={styles.miniAddIcon}>
                    <Icon name="arrowRight" />
                  </span>
                  {t.seeCount(animals.length)}
                </Link>
              </li>
            ) : null}
            <AddPetItem desktopOnly={animals.length > 5} />
          </Carousel>
        </section>

        {/* Escritorio (maqueta, sección 9): acciones, próximos y un banner; abajo, un banner y consejos a lo ancho */}
        <QuickActions
          animals={animals.map((animal) => ({ id: animal.id, name: animal.name, photoUrl: animal.photoUrl }))}
          className={styles.quickActions}
        />
        <NextCare upcoming={upcoming} doses={doses} animals={animals} today={date} className={styles.nextCare} />
        {side1 ? <AdSlot slot="homeSide1" today={date} className={styles.sideBanner} /> : null}
        {side2 ? <AdSlot slot="homeSide2" today={date} className={styles.sideBanner} /> : null}
        <FutureCard {...tips} className={side2 ? `${styles.future} ${styles.futureWide}` : styles.future} />
      </div>
    </>
  );
}
