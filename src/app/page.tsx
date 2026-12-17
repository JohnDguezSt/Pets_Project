import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Blob } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { ageFrom, parseCivilDate, todayIn, toIsoDate } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { slotShown } from "@/features/ads/campaigns";
import { formatAge } from "@/features/animals/format-age";
import { FutureCard } from "@/features/shell/FutureCard";
import { AppShell } from "@/features/shell/AppShell";
import { Carousel } from "@/features/shell/Carousel";
import { Brand } from "@/features/shell/Brand";
import { ShellHeader } from "@/features/shell/ShellHeader";
import { getMessages } from "@/i18n";
import { getMyDisplayName, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import styles from "./page.module.css";

/** Inicio: bienvenida sin sesión; con sesión, el resumen (opción B: lo futuro marcado). */
export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const user = await getCurrentUser();
  return user ? <Dashboard userId={user.id} /> : <Welcome />;
}

function Welcome() {
  const t = getMessages().home;
  return (
    <main className={`${styles.welcome} toneInk`}>
      <Blob tone="amber" shape={1} className={styles.welcomeBlobAmber} />
      <Blob tone="teal" shape={2} className={styles.welcomeBlobTeal} />
      <div className={styles.welcomeInner}>
        <Brand className={styles.welcomeBrand} />
        <h1 className={styles.welcomeTitle}>{t.welcomeTitle}</h1>
        <p className={styles.welcomeIntro}>{t.welcomeIntro}</p>
        <div className={styles.welcomeArt} aria-hidden="true">
          <span className={`${styles.artCircle} ${styles.artLg}`}>
            <Icon name="dog" />
          </span>
          <span className={`${styles.artCircle} ${styles.artSm}`}>
            <Icon name="cat" />
          </span>
        </div>
        <div className={styles.welcomeActions}>
          <Link href="/entrar" className={styles.haveAccount}>
            {t.haveAccount}
          </Link>
          {/* En móvil es solo la flecha; en escritorio se lee «Crear cuenta». */}
          <Link href="/crear-cuenta" className={styles.start}>
            <span className={styles.startLabel}>{t.start}</span>
            <Icon name="arrowRight" />
          </Link>
        </div>
      </div>
    </main>
  );
}

async function Dashboard({ userId }: { userId: string }) {
  const t = getMessages().home;
  const [name, animals, timeZone] = await Promise.all([
    getMyDisplayName(userId),
    listMyAnimals(),
    getMyTimeZone(userId),
  ]);
  const today = todayIn(timeZone);
  const date = toIsoDate(today);
  // Banners (maqueta, sección 9): en móvil, uno arriba en lugar de la bienvenida;
  // en escritorio vuelve la bienvenida y van dos: a la derecha y abajo a la izquierda.
  const top = slotShown("homeTop", date);
  const side1 = slotShown("homeSide1", date);
  const side2 = slotShown("homeSide2", date);
  const quickActions = { icon: "zap" as const, ...t.quickActions };
  const nextCare = { icon: "calendar" as const, ...t.nextCare };
  const tips = { icon: "lightbulb" as const, ...t.tips };

  return (
    <AppShell current="home" tabBar>
      <ShellHeader title={name ? t.greetingName(name) : t.greeting} subtitle={t.subtitle} />
      <div className={styles.grid}>
        {top ? <AdSlot slot="homeTop" today={date} className={styles.topBanner} /> : null}
        <section className={styles.hero} data-mobile-hidden={top || undefined} aria-labelledby="hero-title">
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

        <section className={styles.panel} aria-labelledby="pets-title">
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
          {/* Móvil: carrusel con las primeras 5 y puntos. Tableta y escritorio: las primeras 3 y «Agregar». */}
          <Carousel label={t.carousel} className={styles.mini}>
            {animals.slice(0, 5).map((animal, index) => {
              const age = ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today);
              return (
                <li key={animal.id} data-mobile-only={index >= 3 || undefined}>
                  <Link href={`/mis-mascotas/${animal.id}`} className={styles.miniCard}>
                    <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.miniPhoto} />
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
            <li data-desktop-only={animals.length > 5 || undefined}>
              <Link href="/mis-mascotas/nueva" className={styles.miniAdd}>
                <span className={styles.miniAddIcon}>
                  <Icon name="plus" />
                </span>
                {t.addPet}
              </Link>
            </li>
          </Carousel>
        </section>

        {/* Escritorio (maqueta, sección 9): acciones, próximos y un banner; abajo, un banner y consejos a lo ancho */}
        <FutureCard {...quickActions} className={styles.future} />
        <FutureCard {...nextCare} className={styles.future} />
        {side1 ? <AdSlot slot="homeSide1" today={date} className={styles.sideBanner} /> : null}
        {side2 ? <AdSlot slot="homeSide2" today={date} className={styles.sideBanner} /> : null}
        <FutureCard {...tips} className={side2 ? `${styles.future} ${styles.futureWide}` : styles.future} />
      </div>
    </AppShell>
  );
}
