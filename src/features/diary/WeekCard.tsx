import type { Mood } from "@/domain/diary/diary";
import { artSrc } from "@/features/health/CareArt";
import { RoutineArt } from "@/features/routines/RoutineArt";
import { getMessages, locale } from "@/i18n";
import { Face, type FaceLook } from "./Face";
import { moodLabel } from "./mood";
import styles from "./Summary.module.css";

export type WeekDay = { day: string; mood: Mood | null; minutes: number };
export type WeekTotals = { minutes: number; walks: number; meals: number; chores: number };

const letter = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });
const long = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", timeZone: "UTC" });
const date = (day: string) => new Date(`${day}T00:00:00Z`);

/** Los últimos siete días de un vistazo: cuánto paseó, cómo estuvo y cuánto se hizo. Lo que no se marcó no se cuenta como falta. */
export function WeekCard({ face, sex, days, totals, today }: { face: FaceLook; sex: string | null; days: readonly WeekDay[]; totals: WeekTotals; today: string }) {
  const t = getMessages().diary.week;
  const most = Math.max(...days.map((day) => day.minutes));
  return (
    <section className={styles.card}>
      <h2>{t.title}</h2>
      <ol role="list" className={styles.week}>
        {days.map(({ day, mood, minutes }) => (
          <li key={day} className={styles.day} data-today={day === today || undefined}>
            <span className="visuallyHidden">{t.day(long.format(date(day)), mood ? moodLabel(mood, sex) : t.noMood, minutes)}</span>
            <span className={styles.column} aria-hidden="true">
              {minutes > 0 ? (
                <>
                  {minutes}
                  <span className={styles.bar} style={{ "--part": minutes / most } as React.CSSProperties} />
                </>
              ) : null}
            </span>
            <span className={styles.mood} data-empty={mood ? undefined : ""} aria-hidden="true">
              {mood ? <Face look={face} mood={mood} /> : null}
            </span>
            <span aria-hidden="true">{day === today ? getMessages().diary.today : letter.format(date(day)).toLocaleUpperCase(locale)}</span>
          </li>
        ))}
      </ol>
      {most > 0 ? <p className={styles.source}>{t.hint}</p> : null}
      {totals.walks + totals.meals + totals.chores > 0 ? (
        <ul role="list" className={styles.totals}>
          {totals.walks > 0 ? (
            <li className={styles.total}>
              {/* eslint-disable-next-line @next/next/no-img-element -- dibujo propio, ya a su medida */}
              <img src={artSrc("leash")} alt="" />
              <b>{t.total(totals.minutes)}</b>
              {t.walks(totals.walks)}
            </li>
          ) : null}
          {totals.meals > 0 ? (
            <li className={styles.total}>
              {/* eslint-disable-next-line @next/next/no-img-element -- dibujo propio, ya a su medida */}
              <img src={artSrc("food")} alt="" />
              <b>{totals.meals}</b>
              {t.meals(totals.meals)}
            </li>
          ) : null}
          {totals.chores > 0 ? (
            <li className={styles.total}>
              <RoutineArt kind="brush" />
              <b>{totals.chores}</b>
              {t.chores(totals.chores)}
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}
