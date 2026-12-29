"use client";

import { startTransition, ViewTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Select } from "@/design-system/primitives";
import { MEAL_HOURS, MEALS, type Meal, timesOf } from "@/domain/feeding/feeding";
import { formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import styles from "./Plate.module.css";

const t = getMessages().feeding;

export const slotIcons: Record<Meal, IconName> = { morning: "sunset", afternoon: "sun", night: "moon" };
const slotTimes = Object.fromEntries(MEALS.map((meal) => [meal, timesOf(meal)])) as Record<Meal, string[]>;

export type Moments = Partial<Record<Meal, string>>;

/** Mañana, tarde y noche: uno o varios, cada uno con su hora. Lo usan el plato y las rutinas. */
export function MomentPicker({ id, label, times, onChange }: { id: string; label: string; times: Moments; onChange: (change: (last: Moments) => Moments) => void }) {
  return (
    <div role="group" aria-label={label} className={styles.trio}>
      {MEALS.map((meal) => {
        const time = times[meal];
        return (
          <div key={meal} className={styles.slot}>
            <button
              type="button"
              className={styles.pick}
              aria-pressed={time !== undefined}
              onClick={() => startTransition(() => onChange((last) => ({ ...last, [meal]: last[meal] ? undefined : MEAL_HOURS[meal].usual })))}
            >
              <Icon name={slotIcons[meal]} />
              {t.slots[meal]}
              {time ? null : <small>{t.addSlot}</small>}
            </button>
            {time ? (
              <ViewTransition enter="rowIn" exit="rowOut" default="none">
                <div>
                  <Select
                    id={`${id}-${meal}`}
                    size="sm"
                    aria-label={t.hourOf(t.slots[meal])}
                    options={[...new Set([...slotTimes[meal], time])].map((value) => ({ value, label: formatTime(value) }))}
                    value={time}
                    onValueChange={(value) => onChange((last) => ({ ...last, [meal]: value }))}
                  />
                </div>
              </ViewTransition>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
