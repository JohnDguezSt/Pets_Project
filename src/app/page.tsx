import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { ageFrom, parseCivilDate, todayIn } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { SHOW_HOUSE_AD, slotShown } from "@/features/ads/campaigns";
import { loadReminders } from "@/features/agenda/load";
import { formatAge } from "@/features/animals/format-age";
import { Celebrations } from "@/features/celebrations/Celebrations";
import { listCelebrations } from "@/features/celebrations/list";
import { castOf } from "@/features/characters/cast";
import { diaryPet } from "@/features/diary/diary-pet";
import { listAnniversaries } from "@/features/farewell/anniversaries";
import { HeartCard } from "@/features/farewell/PastCard";
import { AfterList } from "@/features/home/AfterList";
import styles from "@/features/home/Home.module.css";
import { HomeHeader } from "@/features/home/HomeHeader";
import { HomeSection } from "@/features/home/HomeSection";
import { HomeSky } from "@/features/home/HomeSky";
import { HomeStage } from "@/features/home/HomeStage";
import { NextEmpty, NextLoading } from "@/features/home/NextEmpty";
import { nextUp } from "@/features/home/next-up";
import { NextUp } from "@/features/home/NextUp";
import { PetsRow, PetsRowLoading } from "@/features/home/PetsRow";
import { loadRecentCare } from "@/features/home/recent";
import { RecentList, RowsLoading } from "@/features/home/RecentList";
import { SideAd } from "@/features/home/SideAd";
import { SkyClock } from "@/features/home/SkyClock";
import { QuickCard, QuickCardLoading } from "@/features/register/QuickCard";
import { RegisterButton, StarterRows } from "@/features/register/RegisterActions";
import { choreNow, isWalk, walkNow } from "@/features/routines/chores";
import { loadChores } from "@/features/routines/load";
import { HomeChore } from "@/features/routines/TodayChores";
import { localParts } from "@/features/treatments/format";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyDisplayName, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";

/**
 * Inicio con sesión (maqueta limpia, 28 dic 2026). Sin sesión, el proxy
 * sirve la bienvenida (src/app/(fuera)/bienvenida) en esta misma dirección. La
 * estructura se ve al instante y lo de la cuenta llega después.
 */
export default function HomePage() {
  return (
    <AppShell
      current="home"
      tabBar
      backdrop={
        <>
          <HomeSky />
          <SkyClock />
        </>
      }
      sideNote={
        <Suspense fallback={SHOW_HOUSE_AD ? <Skeleton className={styles.adSkeleton} /> : null}>
          <SideAd />
        </Suspense>
      }
    >
      <Suspense fallback={<DashboardLoading />}>
        <Dashboard />
      </Suspense>
    </AppShell>
  );
}

/** Cuántos cuidados caben después de «lo que sigue» (en celular, uno menos). */
const ROWS = 4;

function DashboardLoading() {
  const t = getMessages().home;
  return (
    <div className={styles.home}>
      <HomeHeader title={<Skeleton className={styles.greetingSkeleton} />} />
      <HomeStage>
        <NextLoading />
      </HomeStage>
      <div className={styles.columns}>
        <div className={styles.left}>
          <PetsRowLoading className={styles.petsSection} />
          <QuickCardLoading className={styles.quick} />
        </div>
        <div className={styles.right}>
          <HomeSection title={t.after.title} className={styles.after}>
            <RowsLoading />
          </HomeSection>
          {SHOW_HOUSE_AD ? <Skeleton className={`${styles.ad} ${styles.adSkeleton}`} /> : null}
        </div>
      </div>
    </div>
  );
}

async function Dashboard() {
  const t = getMessages().home;
  const user = await requireUser("/");
  const [name, animals, timeZone, data] = await Promise.all([
    getMyDisplayName(user.id),
    listMyAnimals(),
    getMyTimeZone(user.id),
    loadReminders(user.id),
  ]);
  const today = todayIn(timeZone);
  const { next, after, total } = nextUp(data.reminders);
  const [celebrations, anniversaries, recent, chores] = await Promise.all([
    listCelebrations(animals, today),
    listAnniversaries(user.id, today),
    // Con algo más pendiente no hace falta lo ya hecho.
    after.length === 0 && animals.length > 0 ? loadRecentCare({ timeZone, today: data.today, animals, limit: ROWS }) : [],
    loadChores(data),
  ]);
  const pets = animals.map((animal) => {
    const age = ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today);
    return {
      id: animal.id,
      name: animal.name,
      age: age.kind === "unknown" ? null : formatAge(age, { short: true }),
      photoUrl: animal.photoUrl,
      photoLargeUrl: animal.photoLargeUrl,
      tag: celebrations.find((item) => item.animalId === animal.id)?.tag ?? null,
    };
  });
  const registerAnimals = animals.map(({ id, name, photoUrl }) => ({ id, name, photoUrl }));
  const last = recent[0];
  const canMark = new Set(data.animals.flatMap((animal) => (animal.canMark ? [animal.id] : [])));
  const walkers = animals.filter((animal) => canMark.has(animal.id)).map((animal) => ({ ...diaryPet(animal), photoUrl: animal.photoUrl }));
  const now = localParts(new Date(), timeZone).time;
  const walk = walkNow(chores, now);
  const first = choreNow(chores, now);
  // Un solo paseo: si el de ahora es otro, va el mismo que se puede comenzar.
  const chore = first && isWalk(first) ? walk : first;

  return (
    <div className={`${styles.home} ${appear}`}>
      <HomeHeader title={name ? t.greetingName(name) : t.greeting} />
      <HomeStage cast={castOf(data.animals, data.today, next?.animalId)}>
        <NextUp item={next} data={data}>
          {animals.length === 0 ? (
            <NextEmpty
              title={t.firstPet.title}
              icon="pawPrint"
              kicker={false}
              action={
                <ButtonLink block variant="next" href="/mis-mascotas/nueva">
                  <Icon name="plus" />
                  {getMessages().myPets.add}
                </ButtonLink>
              }
            >
              {t.firstPet.text}
            </NextEmpty>
          ) : last ? (
            <NextEmpty title={t.next.allDone} icon="check" action={<RegisterButton look="neutral" animals={registerAnimals} />}>
              {t.next.last} {last.kind ? `${last.kind} · ` : null}
              <b>{last.title}</b>
              {last.sentence}
            </NextEmpty>
          ) : (
            <NextEmpty title={t.next.firstCare} icon="heart" art="vaccine" action={<RegisterButton look="next" animals={registerAnimals} />}>
              {t.next.firstCareText}
            </NextEmpty>
          )}
        </NextUp>
      </HomeStage>
      {celebrations.length > 0 || anniversaries.length > 0 ? (
        <div className={styles.notices}>
          {/* Cumpleaños de hoy, con su botón. */}
          {celebrations.length > 0 ? <Celebrations items={celebrations} cards /> : null}
          {/* Aniversario de quien falleció, solo si lo pidió en Avisos: una tarjeta sobria. */}
          {anniversaries.map((item) => (
            <HeartCard
              key={item.id}
              href={`/mis-mascotas/${item.id}`}
              title={getMessages().farewell.anniversary.title(item.name, item.years)}
              text={getMessages().farewell.anniversary.text}
            />
          ))}
        </div>
      ) : null}
      <div className={styles.columns}>
        <div className={styles.left}>
          {pets.length > 0 ? <PetsRow pets={pets} className={styles.petsSection} /> : null}
          <QuickCard animals={registerAnimals} className={styles.quick} />
        </div>
        <div className={styles.right}>
          <HomeChore chore={chore} walk={walk} more={chores.length > 1} pets={walkers} className={styles.chore} />
          <AfterList
            items={after.slice(0, ROWS)}
            data={data}
            link={after.length > ROWS - 1 ? t.after.seeAll(total) : t.after.seeAgenda}
            className={styles.after}
          >
            {recent.length > 0 ? (
              <HomeSection title={t.after.doneTitle} link={{ href: "/agenda", label: t.after.seeAgenda }} className={styles.after}>
                <RecentList items={recent} />
              </HomeSection>
            ) : animals.length > 0 ? (
              <HomeSection title={t.starter.title} className={`${styles.after} ${styles.wideOnly}`}>
                <StarterRows animals={registerAnimals} />
              </HomeSection>
            ) : null}
          </AfterList>
          {slotShown("home", data.today) ? <AdSlot slot="home" today={data.today} quiet className={styles.ad} /> : null}
        </div>
      </div>
    </div>
  );
}
