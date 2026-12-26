"use client";

import { type ReactNode, startTransition, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Carved, Chips, ScreenMotion } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { AdoptedWall } from "./AdoptedWall";
import { NameSearch } from "./NameSearch";
import { type Adopted, byName, byYear, MANY_FROM, type Remembered, type Room } from "./past";
import { MemoriesBand, NoOne, Shelf } from "./Shelf";
import styles from "./Shelf.module.css";

const ALL = "*";
/** Año de quien se guardó sin fecha. */
const UNDATED = "sin-fecha";

/**
 * «Recuerdos» (maqueta aprobada el 25 dic 2026): la repisa de quienes
 * fallecieron y la pared de quienes fueron adoptados, cada una en su pestaña.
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

  return (
    <>
      <MemoriesBand />
      <Carved className={styles.fold} data-room={room}>
        <div role="group" aria-label={t.tabs} data-tabs="" className={styles.tabs}>
          {tab("remembered", t.remembered, remembered.length)}
          {tab("adopted", t.adopted, adopted.length)}
        </div>
        <ScreenMotion key={room} calm>
          <div className={styles.body}>
            {room === "remembered" ? (
              remembered.length === 0 ? (
                <NoOne title={t.emptyTitle} text={t.emptyText}>
                  <ButtonLink href="/mis-mascotas/anteriores/agregar">
                    <Icon name="plus" />
                    {t.addFirst}
                  </ButtonLink>
                </NoOne>
              ) : (
                <>
                  <ByYear items={remembered} show={(pets, label) => <Shelf pets={pets} label={label} />} label={t.remembered} grid />
                  {remembered.some((pet) => pet.altar?.lit) ? (
                    <p className={styles.lit}>
                      <Icon name="flame" />
                      {t.candlesLit}
                    </p>
                  ) : null}
                </>
              )
            ) : adopted.length === 0 ? (
              <NoOne title={t.noAdoptedTitle} text={t.noAdoptedText}>
                <ButtonLink href="/mis-mascotas">{t.noAdoptedAction}</ButtonLink>
              </NoOne>
            ) : (
              <>
                <p className={styles.intro}>{t.adoptedIntro}</p>
                <ByYear items={adopted} show={(pets, label) => <AdoptedWall pets={pets} label={label} />} label={t.adopted} />
              </>
            )}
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
  grid = false,
}: {
  items: readonly T[];
  show: (items: readonly T[], label: string) => ReactNode;
  label: string;
  /** Los años con pocos se acomodan uno junto al otro. */
  grid?: boolean;
}) {
  const t = getMessages().farewell.past;
  const [query, setQuery] = useState("");
  const [year, setYear] = useState(ALL);
  if (items.length < MANY_FROM) return show(items, label);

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
        <div className={styles.yearGroups} data-grid={grid || undefined}>
          {groups.map((group) => (
            <section key={group.year ?? UNDATED} className={styles.year} data-many={group.items.length > 1 || undefined}>
              <h2 className={styles.yearTitle}>{group.year ?? t.noDate}</h2>
              {show(group.items, group.year ?? t.noDate)}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
