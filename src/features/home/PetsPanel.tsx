"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Carved, CarvedBlob, Skeleton, useNotch } from "@/design-system/patterns";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { getMessages } from "@/i18n";
import styles from "./PetsPanel.module.css";

export type PanelPet = {
  id: string;
  name: string;
  /** Solo en años, para que quepa sobre la foto. */
  age: string | null;
  photoUrl: string | null;
  photoLargeUrl: string | null;
  /** «Cumple hoy». */
  tag: string | null;
};

/** Con más mascotas que esto, la foto ocupa lo mismo en cualquier ancho (ver las reglas del CSS). */
const COUNTED = 9;

/** Lugar de la ilustración 3D (varias especies); mientras llega, dos iconos. */
function Art() {
  return (
    <CarvedBlob className={styles.art}>
      <Icon name="dog" className={styles.artBig} />
      <Icon name="cat" className={styles.artSmall} />
    </CarvedBlob>
  );
}

function Frame({ count, title, children }: { count: number; title: string; children: ReactNode }) {
  return (
    <Carved
      className={styles.panel}
      aria-label={title}
      data-count={Math.min(count, COUNTED)}
      style={{ "--count": count } as CSSProperties}
    >
      <Art />
      {children}
    </Carved>
  );
}

/**
 * «Tus mascotas» de Inicio (maqueta aprobada el 25 dic 2026). Cuántas fotos
 * caben depende del ancho y nunca son verticales; si sobra lugar, ese hueco es
 * «Agregar mascota», y si faltan lugares la fila se desliza.
 */
export function PetsPanel({ pets }: { pets: readonly PanelPet[] }) {
  const t = getMessages().home;
  const row = useRef<HTMLUListElement>(null);
  const previous = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const showPrevious = useNotch(previous);
  const showNext = useNotch(next);
  const [pages, setPages] = useState({ count: 0, current: 0 });

  useEffect(() => {
    const list = row.current;
    if (!list) return;
    const update = () => {
      const { scrollLeft, clientWidth, scrollWidth } = list;
      const last = scrollWidth - clientWidth;
      const slides = last > 1;
      showPrevious(slides && scrollLeft >= 4);
      showNext(slides && scrollLeft < last - 4);
      const count = slides ? Math.ceil(scrollWidth / clientWidth - 0.05) : 0;
      const current = scrollLeft >= last - 4 ? count - 1 : Math.round(scrollLeft / clientWidth);
      setPages((pages) => (pages.count === count && pages.current === current ? pages : { count, current }));
    };
    update();
    list.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [pets.length, showPrevious, showNext]);

  if (pets.length === 0)
    return (
      <Frame count={0} title={t.firstPet.title}>
        <div className={styles.inner}>
          <div className={styles.head}>
            <h2 className={styles.title}>{t.firstPet.title}</h2>
          </div>
          <div className={styles.first}>
            <p>{t.firstPet.text}</p>
            <Link href="/mis-mascotas/nueva" className={styles.solid}>
              <Icon name="plus" />
              {getMessages().myPets.add}
            </Link>
          </div>
        </div>
      </Frame>
    );

  const slide = (direction: 1 | -1) => {
    const list = row.current;
    if (!list) return;
    const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollBy({ left: direction * (list.clientWidth + gap), behavior: calm ? "auto" : "smooth" });
  };

  return (
    <Frame count={pets.length} title={t.pets}>
      <div className={styles.inner}>
        <div className={styles.head}>
          <div className={styles.headText}>
            <h2 className={styles.title}>{t.pets}</h2>
            <p>{t.registered(pets.length)}</p>
          </div>
          <div className={styles.headLinks}>
            <Link href="/mis-mascotas" className={styles.solid}>
              {t.seeAll}
            </Link>
            <Link href="/mis-mascotas/nueva" className={`${styles.outline} ${styles.whenFull}`}>
              <Icon name="plus" />
              {t.add}
            </Link>
          </div>
        </div>
        <ul ref={row} role="list" aria-label={t.carousel} className={`${styles.row} enterList`}>
          {pets.map((pet) => (
            <li key={pet.id} className={styles.slot}>
              <Link href={`/mis-mascotas/${pet.id}`} className={styles.pet}>
                <PetPhoto
                  id={pet.id}
                  name={pet.name}
                  url={pet.photoUrl}
                  largeUrl={pet.photoLargeUrl}
                  sizes="(width >= 43.75rem) 20rem, 46vw"
                  className={styles.photo}
                />
                {pet.tag ? (
                  <span className={styles.tag}>
                    <Icon name="cake" size="sm" />
                    {pet.tag}
                  </span>
                ) : null}
                <span className={styles.caption}>
                  <span className={styles.name} title={pet.name}>
                    {pet.name}
                  </span>
                  {pet.age}
                </span>
              </Link>
            </li>
          ))}
          <li className={styles.hole}>
            <Link href="/mis-mascotas/nueva" className={styles.add}>
              <span className={styles.addIcon}>
                <Icon name="plus" />
              </span>
              {t.addPet}
            </Link>
          </li>
        </ul>
        <div className={styles.foot}>
          {pets.length > 2 ? (
            <>
              <Link href="/mis-mascotas" className={styles.footLink}>
                {t.seeAll}
              </Link>
              <span className={styles.dots} aria-hidden="true" data-testid="carousel-dots">
                {Array.from({ length: pages.count }, (_, index) => (
                  <span key={index} data-active={index === pages.current || undefined} />
                ))}
              </span>
            </>
          ) : (
            <span>{t.missing}</span>
          )}
        </div>
      </div>
      <Link href="/mis-mascotas/nueva" data-cut="pill" className={styles.corner}>
        <Icon name="plus" />
        {t.add}
      </Link>
      <button ref={previous} type="button" data-cut="pill" data-notch="0" data-closed="" className={styles.arrow} data-side="start" aria-label={t.previous} onClick={() => slide(-1)}>
        <Icon name="chevronLeft" />
      </button>
      <button ref={next} type="button" data-cut="pill" data-notch="0" data-closed="" className={styles.arrow} data-side="end" aria-label={t.next} onClick={() => slide(1)}>
        <Icon name="chevronRight" />
      </button>
    </Frame>
  );
}

/** El contenedor mientras llegan las mascotas. */
export function PetsPanelLoading() {
  const t = getMessages();
  return (
    <Frame count={COUNTED} title={t.home.pets}>
      <div className={styles.inner} data-loading>
        <div className={styles.head}>
          <h2 className={styles.title}>{t.home.pets}</h2>
        </div>
        <span role="status" className="visuallyHidden">
          {t.ui.loadingPets}
        </span>
        <div className={styles.row} aria-hidden="true">
          {Array.from({ length: COUNTED }, (_, index) => (
            <span key={index} className={styles.slot}>
              <Skeleton className={styles.photoSkeleton} />
            </span>
          ))}
        </div>
      </div>
    </Frame>
  );
}
