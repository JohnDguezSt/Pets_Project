import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Carved, CarvedBlob } from "@/design-system/patterns";
import { Bouquet } from "@/features/altar/drawings";
import { ShelfCandle } from "@/features/altar/ShelfCandle";
import { getMessages } from "@/i18n";
import type { Remembered } from "./past";
import styles from "./Shelf.module.css";

const ADD = "/mis-mascotas/anteriores/agregar";

/** La banda de «Recuerdos», con «Guardar otro recuerdo». */
export function MemoriesBand() {
  const t = getMessages().farewell.past;
  return (
    <Carved className={styles.band}>
      <CarvedBlob className={styles.art}>
        <Icon name="flower" />
      </CarvedBlob>
      <div className={styles.head}>
        <Link href="/mis-mascotas" className={styles.back} aria-label={t.back}>
          <Icon name="arrowLeft" />
        </Link>
        <h1 className={styles.title}>{t.title}</h1>
        <p>{t.intro}</p>
      </div>
      <Link href={ADD} className={styles.add}>
        <Icon name="plus" />
        {t.addAnother}
      </Link>
      <Link href={ADD} data-cut="pill" className={styles.corner} aria-label={t.addAnother}>
        <Icon name="plus" />
        {t.addShort}
      </Link>
    </Carved>
  );
}

/** Lo que hay de un lado del marco: una vela de su altar o sus flores. Sin altar, nada. */
function Side({ pet, index }: { pet: Remembered; index: number }) {
  const { altar } = pet;
  if (index === 1 && altar?.flowers) {
    return (
      <svg className={styles.flowers} viewBox="-40 -100 80 100" aria-hidden="true">
        <Bouquet flower={altar.flowers} />
      </svg>
    );
  }
  if (!altar || altar.candles <= index) return null;
  return <ShelfCandle height={index === 0 ? 46 : 34} lit={altar.lit} beat={index} className={styles.candle} />;
}

/** Cada quien en su marco, sobre la repisa. */
export function Shelf({ pets, label }: { pets: readonly Remembered[]; label: string }) {
  return (
    <ul role="list" aria-label={label} className={styles.shelf} data-few={pets.length < 3 || undefined}>
      {pets.map((pet) => {
        const dates = [pet.years, pet.lived].filter(Boolean).join(" · ");
        return (
          <li key={pet.id} className={styles.place}>
            <span className={styles.stand}>
              <Side pet={pet} index={0} />
              <span className={styles.frame}>
                {pet.photo ? (
                  // La foto ya viene en su tamaño y con caché propia (/fotos).
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pet.photo} srcSet={pet.photoLarge ? `${pet.photo} 320w, ${pet.photoLarge} 1200w` : undefined} sizes="15rem" alt="" loading="lazy" />
                ) : (
                  <Icon name={pet.icon} />
                )}
              </span>
              <Side pet={pet} index={1} />
            </span>
            <span className={styles.ledge} aria-hidden="true" />
            <Link href={`/mis-mascotas/${pet.id}`} className={styles.name}>
              {pet.name}
            </Link>
            {dates ? <span className={styles.years}>{dates}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Todavía nadie: qué va aquí y cómo empezar. */
export function NoOne({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className={styles.empty}>
      <b>{title}</b>
      {text}
      {children}
    </div>
  );
}
