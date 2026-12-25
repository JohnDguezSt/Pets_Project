"use client";

import Link from "next/link";
import { type ReactNode, startTransition, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Carved, CarvedBlob, Loading, SwapMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { PetList, PetListSkeleton } from "./PetList";
import { PetMosaic, PetMosaicSkeleton, type PetsShown } from "./PetMosaic";
import { type PetsView, rememberPetsView } from "./pets-view";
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

/** Lo que comparten la página y su carga: la banda de color y la vista elegida. */
function Board({
  initial,
  subtitle,
  search,
  children,
}: {
  initial: PetsView;
  subtitle: string;
  search?: ReactNode;
  children: (view: PetsView) => ReactNode;
}) {
  const t = getMessages().myPets;
  const [view, setView] = useState(initial);
  const choose = (next: PetsView) => {
    startTransition(() => setView(next));
    rememberPetsView(next);
  };
  return (
    <>
      <Carved className={styles.band} aria-label={t.title}>
        {/* Lugar de la ilustración 3D (varias especies); mientras llega, dos iconos. */}
        <CarvedBlob className={styles.art}>
          <Icon name="dog" className={styles.artBig} />
          <Icon name="cat" className={styles.artSmall} />
        </CarvedBlob>
        <div className={styles.inner}>
          <div className={styles.head}>
            <h1 className={styles.title}>{t.title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className={styles.tools}>
            <div role="group" aria-label={t.viewLabel} className={styles.switch}>
              {VIEWS.map(({ value, icon }) => (
                <button key={value} type="button" className={styles.option} aria-pressed={view === value} onClick={() => choose(value)}>
                  <Icon name={icon} />
                  {t.views[value]}
                </button>
              ))}
            </div>
            {search}
            <Link href="/mis-mascotas/nueva" className={styles.add}>
              <Icon name="plus" />
              {t.add}
            </Link>
          </div>
        </div>
        <Link href="/mis-mascotas/nueva" data-cut="pill" className={styles.corner}>
          <Icon name="plus" />
          <span>
            {t.addShort}
            <span className="visuallyHidden"> {t.addShortRest}</span>
          </span>
        </Link>
      </Carved>
      <SwapMotion key={view}>
        <div>{children(view)}</div>
      </SwapMotion>
    </>
  );
}

/** Mis mascotas (maqueta aprobada el 25 dic 2026): mosaico o lista, en el mismo lugar; la elección se recuerda en este dispositivo. */
export function PetsBoard({ initial, ...pets }: { initial: PetsView } & Omit<PetsShown, "searching">) {
  const t = getMessages().myPets;
  const [query, setQuery] = useState("");
  const words = plain(query.trim());
  const animals = words ? pets.animals.filter(({ name }) => plain(name).includes(words)) : pets.animals;
  const shown = { ...pets, animals, searching: words !== "" };
  return (
    <Board
      initial={initial}
      subtitle={t.count(pets.animals.length)}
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
export function PetsBoardLoading({ initial }: { initial: PetsView }) {
  const t = getMessages();
  return (
    <Board initial={initial} subtitle={t.myPets.counting}>
      {(view) => <Loading label={t.ui.loadingPets}>{view === "list" ? <PetListSkeleton /> : <PetMosaicSkeleton />}</Loading>}
    </Board>
  );
}
