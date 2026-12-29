import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { appear } from "@/design-system/patterns";
import { ageFrom, parseCivilDate, todayIn } from "@/domain/animals/age";
import { loadReminders } from "@/features/agenda/load";
import { formatAge } from "@/features/animals/format-age";
import { FirstPetPanel } from "@/features/animals/FirstPetPanel";
import { countCares, petNotices } from "@/features/animals/pet-notices";
import { MemoriesCard } from "@/features/animals/PetFillers";
import { PetsBoard, PetsBoardLoading } from "@/features/animals/PetsBoard";
import { parsePetsView, PETS_VIEW_COOKIE, type PetsView } from "@/features/animals/pets-view";
import { Celebrations } from "@/features/celebrations/Celebrations";
import { listCelebrations } from "@/features/celebrations/list";
import { castOf } from "@/features/characters/cast";
import { missingLook } from "@/features/characters/character";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { nextUp } from "@/features/home/next-up";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { type AnimalSummary, countMyPastAnimals, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./page.module.css";

const t = getMessages().myPets;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Mis mascotas (M-01): los animales con los que la persona tiene un vínculo activo. */
export default function MyPetsPage({ searchParams }: PageProps<"/mis-mascotas">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<PetsBoardLoading initial="mosaic" />}>
        <MyPetsInChosenView searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

/** Lee la vista elegida antes que los datos, para que el esqueleto ya sea el de esa vista. */
type Props = Pick<PageProps<"/mis-mascotas">, "searchParams">;

async function MyPetsInChosenView({ searchParams }: Props) {
  const view = parsePetsView((await cookies()).get(PETS_VIEW_COOKIE)?.value);
  return (
    <Suspense fallback={<PetsBoardLoading initial={view} />}>
      <MyPets view={view} searchParams={searchParams} />
    </Suspense>
  );
}

async function MyPets({ view, searchParams }: Props & { view: PetsView }) {
  const user = await requireUser("/mis-mascotas");
  const [animals, timeZone, past, reminders, query] = await Promise.all([
    listMyAnimals(),
    getMyTimeZone(user.id),
    countMyPastAnimals(),
    loadReminders(user.id),
    searchParams,
  ]);

  if (animals.length === 0)
    return (
      <>
        <header className={`${styles.emptyHead} ${appear}`}>
          <h1>{t.title}</h1>
        </header>
        <FirstPetPanel />
        {past > 0 ? (
          <div className={styles.emptyMemories}>
            <MemoriesCard count={past} />
          </div>
        ) : null}
      </>
    );

  const today = todayIn(timeZone);
  const ageOf = (animal: AnimalSummary) => {
    const age = ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today);
    return age.kind === "unknown" ? null : formatAge(age, { short: true });
  };
  const celebrations = await listCelebrations(animals, today);
  const editable = new Set(reminders.animals.filter((animal) => animal.canMark).map((animal) => animal.id));
  const asked = animals.flatMap((animal) => {
    const missing = editable.has(animal.id) ? missingLook(animal) : null;
    return missing ? [{ id: animal.id, name: animal.name, missing }] : [];
  });
  const back = animals.find((animal) => animal.id === query.volvio);
  return (
    <>
      <Celebrations items={celebrations} />
      <PetsBoard
        initial={view}
        animals={animals}
        ages={Object.fromEntries(animals.map((animal) => [animal.id, ageOf(animal)]))}
        notices={petNotices(reminders.reminders)}
        cares={countCares(reminders.reminders)}
        past={past}
        cast={castOf(reminders.animals, reminders.today, nextUp(reminders.reminders).next?.animalId)}
        asked={asked}
      />
      <ArrivalToast message={back ? getMessages().farewell.past.restored(back.name) : null} param="volvio" value={query.volvio} />
    </>
  );
}
