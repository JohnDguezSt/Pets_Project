import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { LightCandles } from "@/features/altar/LightCandles";
import { ShelfBouquet, ShelfCandle } from "@/features/altar/ShelfCandle";
import { getMessages } from "@/i18n";
import { type Remembered, SHELF_MAX } from "./past";
import styles from "./Shelf.module.css";

const ADD = "/mis-mascotas/anteriores/agregar";

/** El título sobre el cielo, con «Guardar otro recuerdo». */
export function MemoriesHead({ adopted = false }: { adopted?: boolean }) {
  const t = getMessages().farewell.past;
  return (
    <header className={styles.head}>
      <Link href="/mis-mascotas" className={styles.back} aria-label={t.back}>
        <Icon name="arrowLeft" />
      </Link>
      <div className={styles.words}>
        <h1 className={styles.title}>{t.title}</h1>
        <p>{adopted ? t.adoptedIntro : t.intro}</p>
      </div>
      <Link href={ADD} className={styles.add} aria-label={t.addAnother}>
        <Icon name="plus" />
        <span className={styles.addShort}>{t.addShort}</span>
        <span className={styles.addLong}>{t.addAnother}</span>
      </Link>
    </header>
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
/** Lo que ocupa cada adorno y el marco, en partes de --u (Shelf.module.css). */
const CANDLE = 3.625;
const BOUQUET = 6.5;
/** Lo que un florero se encima en la vela de al lado. */
const OVERLAP = 2.5;
const FRAME = 16;
const GAP = 2.5;
const VACANT = 11;

/** El ancho de las velas y las flores de su altar, a los dos lados del marco. */
const offeringWidth = ({ candles, flowers }: Remembered) => {
  const count = candles?.count ?? 0;
  return count * CANDLE + (flowers ? 2 * BOUQUET - Math.min(count, 2) * OVERLAP : 0);
};

/** Su marco con lo que se puso en su altar: todas sus velas, repartidas a los lados, y sus flores. Sin altar, solo el marco. */
function Offering({ pet, sizes }: { pet: Remembered; sizes: string }) {
  const count = pet.candles?.count ?? 0;
  // Las alturas del centro son las altas: con una o dos velas van esas, junto al marco.
  const all = count === 4 ? HEIGHTS : HEIGHTS.slice(1, 1 + count);
  const half = Math.ceil(count / 2);
  const side = (heights: readonly number[], from: number) =>
    heights.map((height, index) => <ShelfCandle key={height} height={height} lit={pet.candles?.lit ?? false} beat={from + index} className={styles.candle} />);
  return (
    <span className={styles.offering} style={{ "--around": offeringWidth(pet) } as CSSProperties}>
      {pet.flowers ? <ShelfBouquet flower={pet.flowers} className={styles.bouquet} /> : null}
      {side(all.slice(0, half), 0)}
      <Frame pet={pet} sizes={sizes} />
      {side(all.slice(half), half)}
      {pet.flowers ? <ShelfBouquet flower={pet.flowers} mirror className={styles.bouquet} /> : null}
    </span>
  );
}

/** Repisas de lado a lado. Hasta tres, en escritorio, son una sola repisa grande con sus velas y sus palabras. */
export function Shelves({ pets, label, small = false }: { pets: readonly Remembered[]; label: string; small?: boolean }) {
  const t = getMessages().farewell.past;
  const big = !small && pets.length <= SHELF_MAX;
  const total = pets.reduce((sum, pet) => sum + FRAME + offeringWidth(pet) + GAP, pets.length < SHELF_MAX ? VACANT + GAP : 0);
  return (
    <div className={big || small ? styles.fit : `${styles.fit} ${styles.box}`}>
      <ul
        role="list"
        aria-label={label}
        className={styles.shelves}
        data-small={small || undefined}
        data-big={big ? pets.length : undefined}
        style={big ? ({ "--total": total } as CSSProperties) : undefined}
      >
        {pets.map((pet) => (
          <li key={pet.id} className={styles.place}>
            <span className={styles.stand}>
              <Offering pet={pet} sizes={big ? "(width >= 64rem) 20rem, 10rem" : "12rem"} />
            </span>
            <span className={styles.plaque}>
              <Link href={`/mis-mascotas/${pet.id}`} className={styles.name}>
                {pet.name}
              </Link>
              {pet.years ? <span className={styles.years}>{pet.years}</span> : null}
              {big && pet.words ? <span className={styles.said}>{pet.words}</span> : null}
            </span>
          </li>
        ))}
        {big && pets.length < SHELF_MAX ? (
          <li className={styles.place} data-add="">
            <span className={styles.stand}>
              <Link href={ADD} className={styles.vacant}>
                <Icon name="plus" />
                {t.add}
              </Link>
            </span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Uno solo: su marco grande, con sus palabras al lado (debajo en el teléfono). */
export function OneShelf({ pet }: { pet: Remembered }) {
  const t = getMessages().farewell.past;
  const dates = [pet.years, pet.lived].filter(Boolean).join(" · ");
  return (
    <section className={styles.fit} aria-label={t.remembered}>
      <div className={styles.one}>
        <div className={styles.scene}>
          <Offering pet={pet} sizes="(width >= 64rem) 24rem, 12rem" />
        </div>
        <div className={styles.story}>
          <h2 className={styles.storyName}>{pet.name}</h2>
          {dates ? <p className={styles.storyYears}>{dates}</p> : null}
          {pet.words ? <p className={styles.storyWords}>«{pet.words}»</p> : null}
          <div className={styles.actions}>
            <ButtonLink href={`/mis-mascotas/${pet.id}`} variant="neutral">
              {t.seeMemory}
            </ButtonLink>
            {pet.candles ? <LightCandles animalId={pet.id} candles={pet.candles.count} lit={pet.candles.lit} light /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Todavía nadie: un marco vacío que invita a guardar un recuerdo. */
export function EmptyShelf() {
  const t = getMessages().farewell.past;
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
        <div className={styles.story}>
          <h2 className={styles.emptyTitle}>{t.emptyTitle}</h2>
          <p>{t.emptyText}</p>
        </div>
      </div>
    </div>
  );
}
