"use client";

import { type CSSProperties, startTransition, useOptimistic, useSyncExternalStore, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { angleOf, mealAngles } from "@/domain/feeding/feeding";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import type { DiaryPet } from "@/features/diary/DiaryScene";
import { Face } from "@/features/diary/Face";
import { Wave } from "@/features/shell/Wave";
import { formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import type { FeedingPlan, MealMark } from "@/server/feeding";
import { markMeal } from "./actions";
import { Bowl } from "./Bowl";
import { HarmfulFoods } from "./HarmfulFoods";
import { usePlate } from "./PlateWindow";
import styles from "./PlateDay.module.css";

const t = getMessages().feeding;

const land = {
  width: 360,
  height: 470,
  back: "M0 330C60 284 130 292 200 320S310 348 360 306V430C300 450 240 424 170 432S50 452 0 428Z",
  front: "M0 360C70 320 140 330 214 348S320 370 360 338V420C300 440 240 414 170 422S50 442 0 418Z",
} as const;
const hills = (["phone", "tablet", "desktop"] as const).map((size) => ({ size, ...land }));

const cloud = "M20 70C4 70 0 52 14 46C10 26 36 16 50 28C60 4 104 2 112 28C130 14 156 24 154 44C176 42 190 56 178 70Z";

const subscribe = (changed: () => void) => {
  const timer = setInterval(changed, 60_000);
  document.addEventListener("visibilitychange", changed);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", changed);
  };
};
const clock = () => new Date().toTimeString().slice(0, 5);

const at = (angle: number) => ({ "--angle": `${angle.toFixed(1)}deg` }) as CSSProperties;

/**
 * La comida en «Día a día» (maqueta aprobada el 28 dic 2026): su personaje con
 * su plato, el sol a la hora que es y sus comidas en el arco del día, que se
 * marcan de un toque; debajo, qué come. Sin plan, invita a armar su plato. En
 * computadora el cielo es el del perfil.
 */
export function PlateDay({ pet, plan, marks, avoid, now }: { pet: DiaryPet; plan: FeedingPlan | null; marks: readonly MealMark[]; avoid: readonly string[]; /** «HH:MM» al armar la página. */ now: string }) {
  const plate = usePlate();
  const time = useSyncExternalStore(subscribe, clock, () => now);
  const [given, setGiven] = useOptimistic(marks, (list, { time, planId, done }: MealMark & { done: boolean }) =>
    done ? [...list, { time, planId }] : list.filter((mark) => mark.time !== time),
  );
  const times = plan?.times ?? [];
  const angles = mealAngles(times);

  const toggle = (meal: string) => {
    if (!plan || !plate) return;
    const mark = given.find((item) => item.time === meal);
    // Pudo marcarse antes de cambiar de alimento: la marca es del anterior.
    const planId = mark?.planId ?? plan.id;
    startTransition(async () => {
      setGiven({ time: meal, planId, done: !mark });
      const problem = await markMeal(planId, meal, !mark).catch(() => t.errors.failed);
      if (problem) plate.notify(problem);
    });
  };

  return (
    <section aria-label={getMessages().feeding.now} className={styles.plate} data-plate="">
      <div className={styles.land} aria-hidden="true">
        <div className={styles.air}>
          <svg viewBox="0 0 190 72" className={styles.cloud} focusable="false">
            <path d={cloud} />
          </svg>
          <svg viewBox="0 0 190 72" className={styles.cloud} focusable="false">
            <path d={cloud} />
          </svg>
        </div>
        <Wave shapes={hills} />
      </div>

      <div className={styles.stage}>
        <span className={styles.light} style={at(angleOf(time))} aria-hidden="true">
          <span className="grain" />
        </span>
        <svg viewBox="0 0 200 100" preserveAspectRatio="none" className={styles.arc} aria-hidden="true" focusable="false">
          <path d="M0 100A100 100 0 0 1 200 100" />
        </svg>
        <div className={styles.pet} data-face={pet.character ? undefined : ""} aria-hidden="true">
          {pet.character ? <CharacterImage character={pet.character} /> : <Face look={pet.face} mood="usual" />}
        </div>
        <Bowl kinds={plan?.kinds ?? []} careGroup={pet.careGroup} className={styles.bowl} />
        {plan && times.length > 0 ? (
          <ul role="list" aria-label={t.meals} className={styles.meals}>
            {times.map((meal, index) => {
              const done = given.some((mark) => mark.time === meal);
              const content = (
                <>
                  <span className={styles.round}>
                    <Bowl kinds={plan.kinds} careGroup={pet.careGroup} />
                    <span className={styles.tick} data-done={done || undefined}>
                      <Icon name="check" />
                    </span>
                  </span>
                  <span className={styles.hour}>{formatTime(meal)}</span>
                </>
              );
              return (
                <ViewTransition key={meal} enter="rowIn" exit="rowOut" default="none">
                  <li className={styles.place} style={at(angles[index]!)}>
                    {plate ? (
                      <button type="button" className={styles.meal} aria-label={t.mealAt(formatTime(meal))} aria-pressed={done} onClick={() => toggle(meal)}>
                        {content}
                      </button>
                    ) : (
                      <span className={styles.meal}>
                        {content}
                        {done ? <span className="visuallyHidden">, {t.given}</span> : null}
                      </span>
                    )}
                  </li>
                </ViewTransition>
              );
            })}
          </ul>
        ) : null}
      </div>

      <ViewTransition key={plan ? "plan" : "ask"} enter="rowIn" exit="rowOut" default="none">
        {plan ? (
          <div className={styles.card}>
            <div className={styles.head}>
              <div className={styles.what}>
                <h2 className={styles.food}>{plan.food}</h2>
                {plan.portion ? <p className={styles.soft}>{plan.portion}</p> : null}
              </div>
              {plate ? (
                <button type="button" className={styles.edit} aria-label={t.edit} aria-haspopup="dialog" onClick={plate.open}>
                  <Icon name="pencil" />
                </button>
              ) : null}
            </div>
            {avoid.length > 0 ? (
              <div className={styles.avoid}>
                <span className={styles.soft}>{t.avoid}</span>
                <ul role="list" aria-label={t.avoid}>
                  {avoid.map((item) => (
                    <li key={item}>
                      <Icon name="ban" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <HarmfulFoods pet={pet} />
          </div>
        ) : (
          <div className={styles.card} data-empty="">
            <h2 className={styles.ask}>{t.ask(pet.name)}</h2>
            <p>{t.askText}</p>
            <Button block aria-haspopup="dialog" onClick={plate?.open}>
              {t.start}
            </Button>
            <HarmfulFoods pet={pet} />
          </div>
        )}
      </ViewTransition>
    </section>
  );
}
