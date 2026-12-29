import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { diaryPet } from "@/features/diary/diary-pet";
import { AddToDiary, TodayCard } from "@/features/diary/DiaryAdd";
import { DiaryPath, type Month } from "@/features/diary/DiaryPath";
import { DiaryWindow } from "@/features/diary/DiaryWindow";
import { entryView, noteViews } from "@/features/diary/entry-view";
import { Face } from "@/features/diary/Face";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages, locale } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDiary } from "@/server/diary";
import { listHealthRecords } from "@/server/health";
import styles from "./page.module.css";

const t = getMessages().diary;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Cuántos días se ven de una vez. */
const PAGE = 40;
const MOST = 1000;

/** Su diario: el camino de sus días y, en computadora, «¿Cómo está hoy?» a un lado. */
export default function DiaryPage(props: PageProps<"/mis-mascotas/[id]/diario">) {
  return (
    <AppShell
      current="pets"
      tabBar
      backdrop={
        <>
          <HomeSky place="diary" />
          <SkyClock />
        </>
      }
    >
      <Suspense
        fallback={
          <Loading label={t.path.loading} className={styles.page}>
            <Skeleton className={styles.headLoading} />
            <Skeleton className={styles.pathLoading} />
          </Loading>
        }
      >
        <Diary {...props} />
      </Suspense>
    </AppShell>
  );
}

const monthName = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });

async function Diary({ params, searchParams }: PageProps<"/mis-mascotas/[id]/diario">) {
  const [{ id }, { ver, anotar }] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/mis-mascotas/${id}/diario`);
  const shown = Math.min(Math.max(Math.trunc(Number(ver)) || PAGE, PAGE), MOST - 1);
  const [animal, timeZone, rows, records] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    listDiary(id, { limit: shown + 1 }),
    listHealthRecords(id),
  ]);
  if (!animal) notFound();
  const today = toIsoDate(todayIn(timeZone));
  const pet = diaryPet(animal);

  const all = [
    ...rows.map((row) => ({ type: "entry" as const, entry: entryView(row, { timeZone, today, sex: animal.sex }) })),
    ...noteViews(records, today).map((note) => ({ type: "note" as const, note })),
  ];
  const dayOf = (step: (typeof all)[number]) => (step.type === "entry" ? step.entry.day : step.note.day);
  // Las entradas ya vienen en orden; las del mismo día lo conservan.
  const steps = all.toSorted((a, b) => dayOf(b).localeCompare(dayOf(a)));
  const months: Month[] = [];
  for (const step of steps.slice(0, shown)) {
    const key = dayOf(step).slice(0, 7);
    if (months.at(-1)?.key !== key) {
      const year = key.slice(0, 4);
      const name = `${monthName.format(new Date(`${key}-01T00:00:00Z`))}${year === today.slice(0, 4) ? "" : ` de ${year}`}`;
      months.push({ key, title: t.path.month(animal.name, name), steps: [] });
    }
    months.at(-1)!.steps.push(step);
  }

  const [latest] = rows;
  const first = latest && entryView(latest, { timeZone, today, sex: animal.sex });
  const content = (
    <div className={`${styles.page} ${appear}`}>
      <header className={styles.head}>
        <div className={styles.top}>
          <Link href={`/mis-mascotas/${animal.id}?vista=dia`} className={styles.back} aria-label={t.path.back(animal.name)}>
            <Icon name="arrowLeft" />
          </Link>
          <h1 className={styles.title}>{t.title}</h1>
        </div>
        <div className={styles.scene}>
          <span className={styles.pet} data-face={pet.character ? undefined : ""} aria-hidden="true">
            {pet.character ? <CharacterImage character={pet.character} /> : <Face look={pet.face} mood="usual" />}
          </span>
          <p className={styles.lead}>{months[0]?.title ?? (animal.canEdit ? t.path.emptyTitle(animal.name) : t.path.emptyReadOnly)}</p>
        </div>
      </header>
      {animal.canEdit ? (
        <div className={styles.side}>
          <TodayCard pet={pet} now={first?.day === today && first.mood ? first : null} />
        </div>
      ) : null}
      <div className={styles.days}>
        {months.length > 0 ? (
          <>
            {animal.canEdit ? <AddToDiary className={styles.add} /> : null}
            <DiaryPath pet={pet} months={months} />
            {steps.length > shown ? (
              <ButtonLink variant="neutral" href={`/mis-mascotas/${animal.id}/diario?ver=${shown + PAGE}`} scroll={false} className={styles.older}>
                {t.path.older}
              </ButtonLink>
            ) : null}
          </>
        ) : animal.canEdit ? (
          <div className={styles.empty}>
            <TodayCard pet={pet} now={null} />
            <p>{t.path.emptyText}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
  return animal.canEdit ? (
    <DiaryWindow pet={pet} today={today} startOpen={anotar === "1"}>
      {content}
    </DiaryWindow>
  ) : (
    content
  );
}
