"use client";

import { type ReactNode, startTransition, useId, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { ScreenMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { HungPhotos, NoAdopted, OneAdopted, Skirting } from "./AdoptedWall";
import { NameSearch, NoneFound } from "./NameSearch";
import { type Adopted, byName, byYear, MANY_FROM, type Remembered, type Room, SHELF_MAX } from "./past";
import { EmptyShelf, OneShelf, Shelves, Wall } from "./Shelf";
import styles from "./Shelf.module.css";

const t = getMessages().farewell.past;

/**
 * «Recuerdos»: la estantería de quienes fallecieron y la pared de quienes
 * fueron adoptados, cada una en su espacio. Con muchos (refugios, hogares
 * temporales) se ordenan por año, con buscador y saltos a cada año.
 */
export function Memories({
  remembered,
  adopted,
  lived,
  start,
}: {
  remembered: readonly Remembered[];
  adopted: readonly Adopted[];
  /** Cuánto vivió, si solo hay uno en la estantería. */
  lived: string | null;
  start: Room;
}) {
  const uid = useId();
  const [room, setRoom] = useState(start);
  const [query, setQuery] = useState("");
  const all = room === "remembered" ? remembered : adopted;
  const many = all.length >= MANY_FROM;

  const choose = (next: Room) => {
    startTransition(() => {
      setRoom(next);
      setQuery("");
    });
    // Para que «volver» desde una ficha regrese al mismo espacio.
    window.history.replaceState(null, "", next === "adopted" ? "?ver=adoptados" : window.location.pathname);
  };
  const tab = (value: Room, icon: IconName, label: string, count: number) => (
    <button type="button" className={styles.tab} aria-pressed={room === value} onClick={() => choose(value)}>
      <Icon name={icon} />
      {t.tab(label, count)}
    </button>
  );
  const tabs = (
    <div role="group" aria-label={t.tabs} className={styles.tabs}>
      {tab("remembered", "flame", t.remembered, remembered.length)}
      {tab("adopted", "heartHouse", t.adopted, adopted.length)}
    </div>
  );

  const idOf = (year: string | null) => `${uid}${year ?? "sin-fecha"}`;
  const goTo = (year: string | null) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(idOf(year))?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  };
  const byYears = <T extends { name: string; year: string | null }>(
    items: readonly T[],
    count: (n: number) => ReactNode,
    show: (items: T[], label: string) => ReactNode,
  ) => {
    const years = byYear(byName(items, query));
    return (
      <div className={styles.yearList}>
        {years.length === 0 ? <NoneFound query={query} onClear={() => setQuery("")} /> : null}
        {years.map(({ year, items: found }) => (
          <section key={year ?? ""} id={idOf(year)} aria-label={year ?? t.noDate} className={styles.year}>
            <h2 className={styles.yearTitle}>
              {year ?? t.noDate} <span>{count(found.length)}</span>
            </h2>
            {show(found, year ?? t.noDate)}
          </section>
        ))}
      </div>
    );
  };

  const [pet] = remembered;
  const [gone] = adopted;
  const shelf = many ? (
    byYears(
      remembered,
      (n) => n,
      (pets, label) => <Shelves pets={pets} label={label} small />,
    )
  ) : !pet ? (
    <EmptyShelf />
  ) : remembered.length === 1 ? (
    <OneShelf pet={pet} lived={lived} />
  ) : (
    <Shelves pets={remembered} label={t.remembered} />
  );
  const wall = many ? (
    byYears(adopted, t.withFamily, (pets, label) => <HungPhotos pets={pets} label={label} small />)
  ) : !gone ? (
    <NoAdopted />
  ) : adopted.length === 1 ? (
    <OneAdopted pet={gone} />
  ) : (
    <HungPhotos pets={adopted} label={t.adopted} />
  );

  const years = many ? byYear(byName<{ name: string; year: string | null }>(all, query)) : [];
  const look = many || (room === "remembered" && all.length > SHELF_MAX) ? "many" : room === "adopted" ? undefined : all.length === 1 ? "one" : "glow";
  return (
    <Wall room={room} look={look} add={room === "remembered" && remembered.length > 0}>
      {many ? (
        <div className={styles.tools}>
          {tabs}
          <NameSearch value={query} found={byName<{ name: string }>(all, query).length} onChange={setQuery} />
          {years.length > 1 ? (
            <nav aria-label={t.years} className={styles.jumps}>
              {years.map(({ year }) => (
                <button key={year ?? ""} type="button" onClick={() => goTo(year)}>
                  {year ?? t.noDate}
                </button>
              ))}
            </nav>
          ) : null}
        </div>
      ) : (
        tabs
      )}
      <ScreenMotion key={room} calm>
        <div className={styles.room}>
          {room === "remembered" ? shelf : wall}
          {room === "adopted" && !many ? <Skirting /> : null}
        </div>
      </ScreenMotion>
    </Wall>
  );
}
