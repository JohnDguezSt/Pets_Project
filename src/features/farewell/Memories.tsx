"use client";

import { type ReactNode, startTransition, useState } from "react";
import { Carved, Chips, ScreenMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { HungPhotos, NoAdopted, OneAdopted, Skirting } from "./AdoptedWall";
import { NameSearch } from "./NameSearch";
import { type Adopted, byName, byYear, MANY_FROM, type Remembered, type Room, SHELF_MAX } from "./past";
import { EmptyShelf, MemoriesBand, OneShelf, Shelves } from "./Shelf";
import styles from "./Shelf.module.css";

const ALL = "*";
/** Año de quien se guardó sin fecha. */
const UNDATED = "sin-fecha";

/**
 * «Recuerdos»: la repisa grande de quienes fallecieron y las fotos colgadas de
 * quienes fueron adoptados (la vista del 24 dic 2026, con los bloques del
 * diseño nuevo), cada una en su pestaña.
 * Con muchos (refugios, hogares temporales) van por año, con buscador.
 */
export function Memories({ remembered, adopted, start }: { remembered: readonly Remembered[]; adopted: readonly Adopted[]; start: Room }) {
  const t = getMessages().farewell.past;
  const [room, setRoom] = useState(start);

  const choose = (next: Room) => {
    startTransition(() => setRoom(next));
    // Para que «volver» desde una ficha regrese al mismo espacio.
    window.history.replaceState(null, "", next === "adopted" ? "?ver=adoptados" : window.location.pathname);
  };
  const tab = (value: Room, label: string, count: number) => (
    <button type="button" className={styles.tab} aria-pressed={room === value} onClick={() => choose(value)}>
      {t.tab(label, count)}
    </button>
  );

  const [pet] = remembered;
  const shelf = !pet ? (
    <EmptyShelf />
  ) : remembered.length === 1 ? (
    <OneShelf pet={pet} />
  ) : (
    <ByYear items={remembered} label={t.remembered} show={(pets, label, small) => <Shelves pets={pets} label={label} small={small} />} />
  );
  const [gone] = adopted;
  const wall = (
    <>
      {!gone ? (
        <NoAdopted />
      ) : adopted.length === 1 ? (
        <OneAdopted pet={gone} />
      ) : (
        <ByYear items={adopted} label={t.adopted} show={(pets, label, small) => <HungPhotos pets={pets} label={label} small={small} />} />
      )}
      <Skirting />
    </>
  );
  // La luz de las velas sobre la pared, cuando es una sola repisa.
  const glow = room === "remembered" && remembered.length <= SHELF_MAX;

  return (
    <>
      <MemoriesBand />
      <Carved className={styles.fold} data-room={room}>
        <div role="group" aria-label={t.tabs} data-tabs="" className={styles.tabs}>
          {tab("remembered", t.remembered, remembered.length)}
          {tab("adopted", t.adopted, adopted.length)}
        </div>
        <ScreenMotion key={room} calm>
          <div className={styles.body} data-glow={glow || undefined}>
            {room === "adopted" ? wall : shelf}
          </div>
        </ScreenMotion>
      </Carved>
    </>
  );
}

/** Pocos: todos juntos. Muchos: un grupo por año, con buscador y años para filtrar. */
function ByYear<T extends { name: string; year: string | null }>({
  items,
  show,
  label,
}: {
  items: readonly T[];
  show: (items: readonly T[], label: string, small: boolean) => ReactNode;
  label: string;
}) {
  const t = getMessages().farewell.past;
  const [query, setQuery] = useState("");
  const [year, setYear] = useState(ALL);
  if (items.length < MANY_FROM) return show(items, label, false);

  const found = byName(items, query);
  const groups = byYear(found).filter((group) => year === ALL || (group.year ?? UNDATED) === year);
  return (
    <>
      <div className={styles.tools}>
        <NameSearch
          value={query}
          found={found.length}
          onChange={(value) => {
            setQuery(value);
            // Se busca entre todos, no solo en el año elegido.
            setYear(ALL);
          }}
        />
        <Chips
          label={t.years}
          options={[{ value: ALL, label: t.allYears }, ...byYear(items).map((group) => ({ value: group.year ?? UNDATED, label: group.year ?? t.noDate }))]}
          value={year}
          onChange={setYear}
        />
      </div>
      {groups.length === 0 ? (
        <p role="status" className={`${styles.none} enterCalm`}>
          {t.noneFound}
        </p>
      ) : (
        <div className={styles.yearGroups}>
          {groups.map((group) => (
            <section key={group.year ?? UNDATED} className={styles.year}>
              <h2 className={styles.yearTitle}>{group.year ?? t.noDate}</h2>
              {show(group.items, group.year ?? t.noDate, true)}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
