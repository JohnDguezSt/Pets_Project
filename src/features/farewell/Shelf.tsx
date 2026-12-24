import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { LightCandles } from "@/features/altar/LightCandles";
import { ShelfCandle } from "@/features/altar/ShelfCandle";
import { getMessages } from "@/i18n";
import { type Remembered, type Room, SHELF_MAX } from "./past";
import styles from "./Shelf.module.css";

const t = getMessages().farewell.past;
const ADD = "/mis-mascotas/anteriores/agregar";

/** La pared con su encabezado; dentro va uno de los dos espacios (maqueta de «Recuerdos»). */
export function Wall({ room = "remembered", look, add = false, children }: { room?: Room; look?: "glow" | "one" | "many"; add?: boolean; children: ReactNode }) {
  return (
    <div className={room === "remembered" ? `${styles.wall} toneInk` : styles.wall} data-room={room} data-look={look}>
      <div className={styles.head}>
        <Link href="/mis-mascotas" className={styles.back} aria-label={t.back}>
          <Icon name="arrowLeft" />
        </Link>
        <div className={styles.titles}>
          <h1 className={styles.title}>{t.title}</h1>
          <p className={styles.intro}>{room === "remembered" ? t.intro : t.adoptedIntro}</p>
        </div>
        {add ? (
          <Link href={ADD} className={styles.add} aria-label={t.addAnother}>
            <Icon name="plus" />
            <span className={styles.addText}>{t.addAnother}</span>
          </Link>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function Frame({ pet, sizes }: { pet: Remembered; sizes: string }) {
  return (
    <span className={styles.frame}>
      {pet.photo ? (
        // La foto ya viene en su tamaño y con caché propia (/fotos).
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pet.photo} srcSet={pet.photoLarge ? `${pet.photo} 320w, ${pet.photoLarge} 1200w` : undefined} sizes={sizes} alt="" loading="lazy" />
      ) : (
        <Icon name={pet.icon} />
      )}
    </span>
  );
}

const HEIGHTS = [64, 96, 104, 60];

/** Las velas de su altar. Sin altar no se dibuja ninguna. */
function Candles({ pet, from, to, side }: { pet: Remembered; from: number; to: number; side?: "end" }) {
  if (!pet.candles) return null;
  const { count, lit } = pet.candles;
  const heights = HEIGHTS.slice(from, Math.min(to, count));
  if (heights.length === 0) return null;
  return (
    <span className={styles.candles} data-side={side}>
      {heights.map((height, index) => (
        <ShelfCandle key={height} height={height} lit={lit} beat={from + index} className={styles.candle} />
      ))}
    </span>
  );
}

/** Repisas con todos: hasta tres, en escritorio, son una sola repisa grande con sus velas y sus palabras. */
export function Shelves({ pets, label, small = false }: { pets: readonly Remembered[]; label: string; small?: boolean }) {
  const big = !small && pets.length <= SHELF_MAX;
  return (
    <div className={styles.fit}>
      <ul
        role="list"
        aria-label={label}
        className={styles.shelves}
        data-small={small || undefined}
        data-big={big || undefined}
        style={big ? ({ "--places": pets.length + 1 } as CSSProperties) : undefined}
      >
        {pets.map((pet) => (
          <li key={pet.id} className={styles.place}>
            {big ? <Candles pet={pet} from={0} to={2} /> : null}
            <Frame pet={pet} sizes={big ? "(width >= 64rem) 18rem, 9rem" : "10rem"} />
            <span className={styles.plaque}>
              <Link href={`/mis-mascotas/${pet.id}`} className={styles.name}>
                {pet.name}
              </Link>
              {pet.years ? <span className={styles.years}>{pet.years}</span> : null}
              {big && pet.words ? <span className={styles.words}>{pet.words}</span> : null}
            </span>
          </li>
        ))}
        {big ? (
          <li className={styles.place} data-add="">
            <Link href={ADD} className={styles.vacant}>
              <Icon name="plus" />
              {t.add}
            </Link>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Uno solo: su marco grande, con sus palabras al lado (debajo en el teléfono). */
export function OneShelf({ pet, lived }: { pet: Remembered; lived: string | null }) {
  const dates = [pet.years, lived].filter(Boolean).join(" · ");
  return (
    <section className={styles.fit} aria-label={t.remembered}>
      <div className={styles.one}>
        <div className={styles.scene}>
          <Candles pet={pet} from={0} to={pet.candles?.count === 4 ? 2 : 1} />
          <Frame pet={pet} sizes="(width >= 64rem) 20rem, 11rem" />
          <Candles pet={pet} from={pet.candles?.count === 4 ? 2 : 1} to={4} side="end" />
        </div>
        <span className={styles.ledge} aria-hidden="true" />
        <div className={styles.story}>
          <h2 className={styles.storyName}>{pet.name}</h2>
          {dates ? <p className={styles.storyYears}>{dates}</p> : null}
          {pet.words ? <p className={styles.storyWords}>«{pet.words}»</p> : null}
          <div className={styles.actions}>
            <ButtonLink href={`/mis-mascotas/${pet.id}`} block="mobile" className={styles.light}>
              {t.seeMemory}
            </ButtonLink>
            {pet.candles ? <LightCandles animalId={pet.id} candles={pet.candles.count} lit={pet.candles.lit} variant="secondary" /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Todavía nadie: un marco vacío que invita a guardar un recuerdo. */
export function EmptyShelf() {
  return (
    <div className={styles.fit}>
      <div className={styles.one} data-empty="">
        <div className={styles.scene}>
          <ShelfCandle height={70} lit={false} beat={0} className={styles.candle} />
          <Link href={ADD} className={styles.vacant}>
            <Icon name="plus" />
            {t.addFirst}
          </Link>
          <ShelfCandle height={94} lit={false} beat={1} className={styles.candle} />
        </div>
        <span className={styles.ledge} aria-hidden="true" />
        <div className={styles.story}>
          <h2 className={styles.emptyTitle}>{t.emptyTitle}</h2>
          <p>{t.emptyText}</p>
        </div>
      </div>
    </div>
  );
}
