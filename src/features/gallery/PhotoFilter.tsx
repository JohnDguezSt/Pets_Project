"use client";

import { type ReactNode, startTransition, useState } from "react";
import { Icon } from "@/design-system/icons";
import { SwapMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./Gallery.module.css";

export type PhotoFilterValue = "all" | "events";

const OPTIONS = [
  { value: "all", icon: "images" },
  { value: "events", icon: "cake" },
] as const;

/** «Todas» por fecha o solo sus «Festejos»; sin festejos no hay nada que filtrar. */
export function PhotoFilter({
  initial,
  arrival,
  all,
  events,
}: {
  initial: PhotoFilterValue;
  /** Cambia al llegar de nuevo a la galería (p. ej. tras agregar una foto): entonces manda `initial`. */
  arrival: string;
  all: ReactNode;
  events: ReactNode | null;
}) {
  const t = getMessages().gallery;
  const [value, setValue] = useState(initial);
  const [arrived, setArrived] = useState(arrival);
  if (arrived !== arrival) {
    setArrived(arrival);
    setValue(initial);
  }
  if (events === null) return <div className={styles.sections}>{all}</div>;
  return (
    <>
      <div role="group" aria-label={t.filterLabel} className={styles.filters}>
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.filter}
            aria-pressed={value === option.value}
            onClick={() => startTransition(() => setValue(option.value))}
          >
            <Icon name={option.icon} />
            {t.filters[option.value]}
          </button>
        ))}
      </div>
      <SwapMotion key={value}>
        <div className={styles.sections}>{value === "all" ? all : events}</div>
      </SwapMotion>
    </>
  );
}
