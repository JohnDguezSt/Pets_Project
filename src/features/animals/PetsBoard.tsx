"use client";

import Link from "next/link";
import { type ReactNode, startTransition, useEffect, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Loading, SwapMotion } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { AskLooks, type AskedPet } from "@/features/characters/AskLooks";
import type { CastMember } from "@/features/characters/cast";
import { characterOf } from "@/features/characters/character";
import { getMessages } from "@/i18n";
import { PetList, PetListSkeleton } from "./PetList";
import { PetMosaic, PetMosaicSkeleton, type PetsShown } from "./PetMosaic";
import { currentPetsView, type PetsView, rememberPetsView, setCurrentPetsView } from "./pets-view";
import { PetsScene } from "./PetsScene";
import styles from "./PetsBoard.module.css";

const VIEWS = [
  { value: "mosaic", icon: "mosaic" },
  { value: "list", icon: "list" },
] as const;

/** Con más mascotas que esto aparece el buscador (en celular no hay lugar ni hace falta). */
const SEARCH_FROM = 6;

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es-MX");

/** Lo que comparten la página y su carga: el encabezado con su paisaje, la barra y la vista elegida. */
function Board({
  initial,
  subtitle,
  search,
  cares,
  cast,
  ask,
  children,
}: {
  initial: PetsView;
  subtitle: string;
  search?: ReactNode;
  /** Cuidados atrasados y de hoy, de todas. */
  cares?: { late: number; today: number };
  /** Quiénes salen en el encabezado; sin él, aún cargan. */
  cast?: readonly CastMember[];
  /** La pregunta que falta para que alguna tenga personaje. */
  ask?: ReactNode;
  children: (view: PetsView) => ReactNode;
}) {
  const t = getMessages().myPets;
  const [view, setView] = useState(initial);
  // La píldora cambia ya; el contenido, en la transición.
  const [chosen, setChosen] = useState(initial);
  const choose = (next: PetsView) => {
    setChosen(next);
    startTransition(() => setView(next));
    rememberPetsView(next);
  };
  return (
    <>
      <header>
        <div className={styles.head}>
          <div className={styles.heading}>
            <h1 className={styles.title}>{t.title}</h1>
            <p>{subtitle}</p>
          </div>
          <PetsScene cast={cast} />
        </div>
        <div className={styles.bar}>
          <div role="group" aria-label={t.viewLabel} className={styles.switch} data-view={chosen}>
            {VIEWS.map(({ value, icon }) => (
              <button key={value} type="button" className={styles.option} aria-pressed={chosen === value} onClick={() => choose(value)}>
                <Icon name={icon} />
                {t.views[value]}
              </button>
            ))}
          </div>
          {search}
          <Link href="/mis-mascotas/nueva" className={styles.plus} aria-label={t.add}>
            <Icon name="plus" />
          </Link>
          {/* En el mosaico, «Registrar mascota» llena un hueco; en la lista va aquí. */}
          <SwapMotion key={view}>
            <div className={styles.side} data-view={view}>
              {view === "list" ? (
                <ButtonLink href="/mis-mascotas/nueva" variant="neutral" size="sm">
                  <Icon name="plus" />
                  {t.add}
                </ButtonLink>
              ) : cares ? (
                <>
                  <span className={styles.cares} data-late={cares.late > 0 || undefined}>
                    {t.cares(cares.late, cares.today)}
                  </span>
                  <Link href="/agenda" className={styles.agenda}>
                    {t.seeAgenda}
                  </Link>
                </>
              ) : null}
            </div>
          </SwapMotion>
        </div>
      </header>
      {ask}
      <SwapMotion key={view}>
        <div>{children(view)}</div>
      </SwapMotion>
    </>
  );
}

/** Mis mascotas (maqueta aprobada el 28 dic 2026): mosaico o lista, en el mismo lugar; la elección se recuerda en este dispositivo. */
export function PetsBoard({
  initial,
  cares,
  cast,
  asked,
  ...pets
}: {
  initial: PetsView;
  cares: { late: number; today: number };
  cast: readonly CastMember[];
  asked: readonly AskedPet[];
} & Omit<PetsShown, "searching">) {
  const t = getMessages().myPets;
  useEffect(() => setCurrentPetsView(initial), [initial]);
  const [query, setQuery] = useState("");
  const words = plain(query.trim());
  const animals = words ? pets.animals.filter(({ name }) => plain(name).includes(words)) : pets.animals;
  const shown = { ...pets, animals, searching: words !== "" };
  return (
    <Board
      initial={initial}
      subtitle={t.count(pets.animals.length)}
      cares={cares}
      cast={cast}
      ask={<AskLooks pets={asked} ready={pets.animals.filter((animal) => characterOf(animal)).map((animal) => animal.id)} />}
      search={
        pets.animals.length >= SEARCH_FROM ? (
          <div className={styles.search}>
            <Icon name="search" />
            <input
              type="search"
              className={styles.searchInput}
              value={query}
              placeholder={t.search}
              aria-label={t.search}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </div>
        ) : null
      }
    >
      {(view) =>
        animals.length === 0 ? (
          <p role="status" className={styles.notFound}>
            {t.noMatch}
          </p>
        ) : view === "list" ? (
          <PetList {...shown} />
        ) : (
          <PetMosaic {...shown} />
        )
      }
    </Board>
  );
}

/** La página mientras llegan las mascotas: el encabezado ya funciona. */
export function PetsBoardLoading() {
  const t = getMessages();
  return (
    <Board initial={currentPetsView()} subtitle={t.myPets.counting}>
      {(view) => <Loading label={t.ui.loadingPets}>{view === "list" ? <PetListSkeleton /> : <PetMosaicSkeleton />}</Loading>}
    </Board>
  );
}
