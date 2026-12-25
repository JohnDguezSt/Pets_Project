import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Skeleton } from "@/design-system/patterns";
import { ageFrom, parseCivilDate, todayIn } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { SHOW_HOUSE_AD, slotShown } from "@/features/ads/campaigns";
import { CareCard } from "@/features/agenda/CareCard";
import { CareCardLoading } from "@/features/agenda/CareCardLoading";
import { loadReminders } from "@/features/agenda/load";
import { formatAge } from "@/features/animals/format-age";
import { Celebrations } from "@/features/celebrations/Celebrations";
import { listCelebrations } from "@/features/celebrations/list";
import { listAnniversaries } from "@/features/farewell/anniversaries";
import { HeartCard } from "@/features/farewell/PastCard";
import { HomeHeader } from "@/features/home/HomeHeader";
import { PetsPanel, PetsPanelLoading } from "@/features/home/PetsPanel";
import { QuickCard, QuickCardLoading } from "@/features/register/QuickCard";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyDisplayName, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./page.module.css";

/**
 * Inicio con sesión (maqueta aprobada el 25 dic 2026). Sin sesión, el proxy
 * sirve la bienvenida (src/app/bienvenida) en esta misma dirección. La
 * estructura se ve al instante y lo de la cuenta llega después.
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

/** Lo que aún no existe: se muestra marcado y sin acción. */
function Tips() {
  const t = getMessages();
  return (
    <section className={styles.tips} aria-labelledby="tips-title">
      <Icon name="lightbulb" className={styles.tipsIcon} />
      <div className={styles.tipsText}>
        <h2 id="tips-title" className={styles.tipsTitle}>
          {t.home.tips.title}
        </h2>
        <p>{t.home.tips.text}</p>
      </div>
      <span className={styles.tag}>{t.nav.soon}</span>
    </section>
  );
}

function DashboardLoading() {
  return (
    <div className={styles.home}>
      <HomeHeader title={<Skeleton className={styles.greetingSkeleton} />}>
        <p>{getMessages().home.subtitle}</p>
      </HomeHeader>
      <PetsPanelLoading />
      <div className={styles.low}>
        <QuickCardLoading className={styles.quick} />
        <CareCardLoading className={styles.care} />
        {SHOW_HOUSE_AD ? <Skeleton className={`${styles.ad} ${styles.adSkeleton}`} /> : null}
      </div>
      <Tips />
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
  const [celebrations, anniversaries] = await Promise.all([listCelebrations(animals, today), listAnniversaries(user.id, today)]);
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

  return (
    <div className={`${styles.home} ${appear}`}>
      <HomeHeader title={name ? t.greetingName(name) : t.greeting}>
        {/* Cumpleaños de hoy: en el saludo, con su botón. */}
        {celebrations.some((item) => !item.done) ? null : <p>{t.subtitle}</p>}
        {celebrations.length > 0 ? <Celebrations items={celebrations} cards /> : null}
      </HomeHeader>
      {/* Aniversario de quien falleció, solo si lo pidió en Avisos: una tarjeta sobria. */}
      {anniversaries.map((item) => (
        <HeartCard
          key={item.id}
          href={`/mis-mascotas/${item.id}`}
          title={getMessages().farewell.anniversary.title(item.name, item.years)}
          text={getMessages().farewell.anniversary.text}
        />
      ))}
      <PetsPanel pets={pets} />
      <div className={styles.low}>
        <QuickCard animals={animals.map(({ id, name, photoUrl }) => ({ id, name, photoUrl }))} className={styles.quick} />
        <CareCard data={data} className={styles.care} />
        {slotShown("home", data.today) ? <AdSlot slot="home" today={data.today} block className={styles.ad} /> : null}
      </div>
      <Tips />
    </div>
  );
}
