import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, Skeleton } from "@/design-system/patterns";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { candlesLit } from "@/domain/animals/altar";
import { lifeSpan, lifeYears } from "@/domain/animals/remembrance";
import { speciesIcon } from "@/features/animals/species-icon";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { Memories } from "@/features/farewell/Memories";
import type { Adopted, Remembered } from "@/features/farewell/past";
import { Wall } from "@/features/farewell/Shelf";
import styles from "@/features/farewell/Shelf.module.css";
import { themOf } from "@/features/farewell/them";
import { formatRecordDate } from "@/features/health/format";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyTimeZone, listMyPastAnimals, type PastAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";

const texts = getMessages().farewell;
const t = texts.past;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/**
 * «Recuerdos»: quienes fallecieron, en una estantería, y quienes fueron
 * adoptados (en la base, «archived»), en su propia pared. Las velas solo salen
 * si se les puso un altar: es opcional y aquí no se propone.
 */
export default function MemoriesPage(props: PageProps<"/mis-mascotas/anteriores">) {
  return (
    <AppShell current="pets" tabBar calm>
      <Suspense
        fallback={
          <Wall>
            <Loading label={getMessages().ui.loadingPets} className={styles.loading}>
              <Skeleton className={styles.loadingFrame} />
              <Skeleton className={styles.loadingFrame} />
            </Loading>
          </Wall>
        }
      >
        <MyMemories {...props} />
      </Suspense>
    </AppShell>
  );
}

const pictureOf = (animal: PastAnimal) => ({
  id: animal.id,
  name: animal.name,
  icon: speciesIcon(animal.careGroup),
  photo: animal.photoUrl,
  photoLarge: animal.photoLargeUrl,
});

const toRemembered = (animal: PastAnimal, now: Date): Remembered => ({
  ...pictureOf(animal),
  years: lifeYears(animal.birthDate, animal.deceasedOn),
  year: animal.deceasedOn?.slice(0, 4) ?? null,
  words: animal.farewellWords,
  candles: animal.candles ? { count: animal.candles.count, lit: candlesLit(animal.candles.litAt, now) } : null,
});

function toAdopted(animal: PastAnimal, timeZone: string): Adopted {
  const day = animal.archivedAt ? toIsoDate(todayIn(timeZone, new Date(animal.archivedAt))) : null;
  return {
    ...pictureOf(animal),
    them: themOf(animal),
    // «nov 2026»: cabe en el sello.
    since: day && formatRecordDate(day, "day", "short").replace(/^\d+ /, ""),
    sinceDay: day && formatRecordDate(day, "day"),
    year: day?.slice(0, 4) ?? null,
  };
}

/** «unos 13 años de vida», si se saben las dos fechas. */
function livedText(animal: PastAnimal): string | null {
  const span = lifeSpan(
    { date: animal.birthDate, precision: animal.birthDatePrecision },
    { date: animal.deceasedOn, precision: animal.deceasedPrecision },
  );
  if (span.kind === "years") return t.yearsLived(span.years, span.approximate);
  return span.kind === "months" ? t.monthsLived(span.months, span.approximate) : null;
}

async function MyMemories({ searchParams }: PageProps<"/mis-mascotas/anteriores">) {
  const user = await requireUser("/mis-mascotas/anteriores");
  const [animals, timeZone, query] = await Promise.all([listMyPastAnimals(), getMyTimeZone(user.id), searchParams]);
  const now = new Date();
  const deceased = animals.filter((animal) => animal.status === "deceased");
  const adopted = animals.filter((animal) => animal.status === "archived").map((animal) => toAdopted(animal, timeZone));
  const justAdopted = adopted.find((animal) => animal.id === query.adoptada);
  const toWall = adopted.length > 0 && (justAdopted !== undefined || query.ver === "adoptados" || deceased.length === 0);
  return (
    <div className={`${styles.page} enterCalm`}>
      <ArrivalToast message={justAdopted ? texts.adoptedNotice(justAdopted.name) : null} />
      <Memories
        // Next conserva esta pantalla: al llegar de nuevo manda el espacio que pide la dirección.
        key={`${query.adoptada ?? ""}${query.ver ?? ""}`}
        remembered={deceased.map((animal) => toRemembered(animal, now))}
        adopted={adopted}
        lived={deceased.length === 1 && deceased[0] ? livedText(deceased[0]) : null}
        start={toWall ? "adopted" : "remembered"}
      />
    </div>
  );
}
