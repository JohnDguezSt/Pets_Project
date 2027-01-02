import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Loading, Skeleton } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import type { Mood } from "@/domain/diary/diary";
import { SUMMARY_DAYS, summarize } from "@/domain/diary/summary";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { doneByDay } from "@/features/diary/days";
import { diaryPet } from "@/features/diary/diary-pet";
import { AddToDiary, TodayCard } from "@/features/diary/DiaryAdd";
import { DiaryPath, type Month, type Step } from "@/features/diary/DiaryPath";
import { DiaryWindow } from "@/features/diary/DiaryWindow";
import { entryView, noteViews, whenOf } from "@/features/diary/entry-view";
import { Face } from "@/features/diary/Face";
import summaryStyles from "@/features/diary/Summary.module.css";
import { VetCard } from "@/features/diary/VetCard";
import { WeekCard } from "@/features/diary/WeekCard";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { AppShell } from "@/features/shell/AppShell";
import { formatDayLong } from "@/features/treatments/format";
import { getMessages, locale } from "@/i18n";
import { listMarks } from "@/server/activity";
import { getMyAnimal, getMyTimeZone, listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDiary } from "@/server/diary";
import { listHealthRecords } from "@/server/health";
import { listMyVeterinarians } from "@/server/veterinarians";
import { listWalks } from "@/server/walks";
import styles from "./page.module.css";

const t = getMessages().diary;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Cuántos días se ven de una vez. */
const PAGE = 40;
const MOST = 1000;
/** De paseos y marcas hay varios por día. */
const PER_DAY = 8;
/** De menos a más lo que conviene mirar: así queda el de cada día en «Su semana». */
const WEIGHT: Record<Mood, number> = { usual: 0, lively: 1, low: 2, off: 3 };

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
  const limit = Math.min(shown * PER_DAY, MOST);
  const [animal, timeZone, rows, records, walks, marks, pets, vets] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    listDiary(id, { limit: shown + 1 }),
    listHealthRecords(id),
    listWalks(id, new Date(0), limit),
    listMarks(id, limit),
    listMyAnimals(),
    listMyVeterinarians(),
  ]);
  if (!animal) notFound();
  const today = toIsoDate(todayIn(timeZone));
  const pet = diaryPet(animal);
  const done = doneByDay({ animalId: animal.id, walks, meals: marks.meals, chores: marks.chores, pets, timeZone });

  const entries = rows.map((row) => entryView(row, { timeZone, today, sex: animal.sex }));
  const dateOf = (day: string) => formatDayLong(day);
  // Lo hecho en un día va en su entrada más reciente; un día sin anotar también sale.
  const told = new Set<string>();
  const all: Step[] = [
    ...entries.map((entry) => {
      const first = !told.has(entry.day);
      told.add(entry.day);
      return { type: "entry" as const, entry, date: dateOf(entry.day), done: first ? (done.get(entry.day) ?? []) : [] };
    }),
    ...[...done].flatMap(([day, list]) => (told.has(day) ? [] : [{ type: "day" as const, day, when: whenOf(day, today, null), date: dateOf(day), done: list }])),
    ...noteViews(records, today).map((note) => ({ type: "note" as const, note })),
  ];
  const dayOf = (step: Step) => (step.type === "entry" ? step.entry.day : step.type === "day" ? step.day : step.note.day);
  // Si alguna lectura llegó a su tope, de ahí para atrás todavía no se sabe todo.
  const oldest = (list: readonly string[], most: number) => (list.length >= most ? list.reduce((a, b) => (a < b ? a : b)) : "");
  const horizon = [
    oldest(walks.map((walk) => toIsoDate(todayIn(timeZone, new Date(walk.startedAt)))), limit),
    oldest(marks.meals.map((meal) => meal.day), limit),
    oldest(marks.chores.map((chore) => chore.day), limit),
    oldest(entries.map((entry) => entry.day), shown + 1),
  ].reduce((a, b) => (a > b ? a : b));
  // Las entradas ya vienen en orden; las del mismo día lo conservan.
  const steps = all.filter((step) => dayOf(step) > horizon).toSorted((a, b) => dayOf(b).localeCompare(dayOf(a)));
  const months: Month[] = [];
  for (const step of steps.slice(0, shown)) {
    const key = dayOf(step).slice(0, 7);
    if (months.at(-1)?.key !== key) {
      const year = key.slice(0, 4);
      const name = `${monthName.format(new Date(`${key}-01T00:00:00Z`))}${year === today.slice(0, 4) ? "" : ` de ${year}`}`;
      // El de este mes no lleva título: lo primero ya es lo de estos días.
      months.push({ key, title: t.path.month(animal.name, name), heading: months.length > 0 || key !== today.slice(0, 7), steps: [] });
    }
    months.at(-1)!.steps.push(step);
  }

  const first = entries[0];
  const week = Array.from({ length: SUMMARY_DAYS }, (_, n) => new Date(Date.parse(today) - (SUMMARY_DAYS - 1 - n) * 86_400_000).toISOString().slice(0, 10));
  const weekDone = week.flatMap((day) => done.get(day) ?? []);
  const totals = {
    minutes: weekDone.reduce((sum, item) => sum + (item.minutes ?? 0), 0),
    walks: weekDone.filter((item) => item.type === "walk" && item.minutes).length,
    untimed: weekDone.filter((item) => item.type === "walk" && !item.minutes).length,
    meals: weekDone.filter((item) => item.type === "meal").length,
    chores: [...Map.groupBy(weekDone.filter((item) => item.type === "chore"), (item) => item.title).values()],
  };
  const weekDays = week.map((day) => ({
    day,
    mood: entries.reduce<Mood | null>((worst, { day: own, mood }) => (own === day && mood && (!worst || WEIGHT[mood] > WEIGHT[worst]) ? mood : worst), null),
    minutes: (done.get(day) ?? []).reduce((sum, item) => sum + (item.minutes ?? 0), 0),
  }));
  const summary = summarize(entries, today);
  const hasWeek = weekDone.length > 0 || weekDays.some((day) => day.mood);
  /** Va en dos lugares según el ancho: cada una es suya, para que sus dibujos no compartan identificadores. */
  const weekCard = () => <WeekCard petId={animal.id} face={pet.face} sex={animal.sex} days={weekDays} totals={totals} today={today} />;
  const headline = months.length > 0 ? t.summary.status[summary.status](animal.name) : animal.canEdit ? t.path.emptyTitle(animal.name) : t.path.emptyReadOnly;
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
          <p className={summaryStyles.headline}>
            {months.length > 0 ? <span>{t.summary.kicker}</span> : null}
            <b>{headline}</b>
          </p>
        </div>
      </header>
      {months.length > 0 ? (
        <div className={styles.side}>
          {animal.canEdit ? <TodayCard pet={pet} now={first?.day === today && first.mood ? first : null} /> : null}
          {hasWeek ? weekCard() : null}
        </div>
      ) : null}
      <div className={styles.days}>
        {months.length > 0 ? (
          <>
            {summary.status === "bad" ? (
              <VetCard
                petId={animal.id}
                sex={animal.sex}
                concerns={summary.concerns}
                phone={vets.find((vet) => vet.animalIds.includes(animal.id))?.phone ?? null}
                canBook={animal.canEdit}
              />
            ) : null}
            {hasWeek ? <div className={styles.narrow}>{weekCard()}</div> : null}
            {animal.canEdit ? <AddToDiary className={styles.add} /> : null}
            <DiaryPath pet={pet} months={months} today={today} />
            {steps.length > shown || horizon ? (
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
