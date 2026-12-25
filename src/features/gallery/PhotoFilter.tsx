"use client";

import { type ReactNode, useState } from "react";
import { Chips, SwapMotion } from "@/design-system/patterns";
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
      <Chips
        label={t.filterLabel}
        options={OPTIONS.map((option) => ({ ...option, label: t.filters[option.value] }))}
        value={value}
        onChange={setValue}
      />
      <SwapMotion key={value}>
        <div className={styles.sections}>{value === "all" ? all : events}</div>
      </SwapMotion>
    </>
  );
}
