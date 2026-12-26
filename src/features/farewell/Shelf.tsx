import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Carved, CarvedBlob } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { LightCandles } from "@/features/altar/LightCandles";
import { ShelfCandle } from "@/features/altar/ShelfCandle";
import { getMessages } from "@/i18n";
import { type Remembered, SHELF_MAX } from "./past";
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
function Candles({ pet, from, to }: { pet: Remembered; from: number; to: number }) {
  if (!pet.candles) return null;
  const { count, lit } = pet.candles;
  const heights = HEIGHTS.slice(from, Math.min(to, count));
  if (heights.length === 0) return null;
  return (
    <span className={styles.candles}>
      {heights.map((height, index) => (
        <ShelfCandle key={height} height={height} lit={lit} beat={from + index} className={styles.candle} />
      ))}
    </span>
  );
}

/** Repisas de lado a lado. Hasta tres, en escritorio, son una sola repisa grande con sus velas y sus palabras. */
export function Shelves({ pets, label, small = false }: { pets: readonly Remembered[]; label: string; small?: boolean }) {
  const t = getMessages().farewell.past;
  const big = !small && pets.length <= SHELF_MAX;
  return (
    <div className={styles.fit}>
      <ul role="list" aria-label={label} className={styles.shelves} data-small={small || undefined} data-big={big || undefined}>
        {pets.map((pet) => (
          <li key={pet.id} className={styles.place}>
            <span className={styles.stand}>
              {big ? <Candles pet={pet} from={0} to={2} /> : null}
              <Frame pet={pet} sizes={big ? "(width >= 64rem) 20rem, 10rem" : "12rem"} />
            </span>
            <span className={styles.plaque}>
              <Link href={`/mis-mascotas/${pet.id}`} className={styles.name}>
                {pet.name}
              </Link>
              {pet.years ? <span className={styles.years}>{pet.years}</span> : null}
              {big && pet.words ? <span className={styles.words}>{pet.words}</span> : null}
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
  const left = pet.candles?.count === 4 ? 2 : 1;
  return (
    <section className={styles.fit} aria-label={t.remembered}>
      <div className={styles.one}>
        <div className={styles.scene}>
          <Candles pet={pet} from={0} to={left} />
          <Frame pet={pet} sizes="(width >= 64rem) 24rem, 12rem" />
          <Candles pet={pet} from={left} to={4} />
        </div>
        <span className={styles.ledge} aria-hidden="true" />
        <div className={styles.story}>
          <h2 className={styles.storyName}>{pet.name}</h2>
          {dates ? <p className={styles.storyYears}>{dates}</p> : null}
          {pet.words ? <p className={styles.storyWords}>«{pet.words}»</p> : null}
          <div className={styles.actions}>
            <ButtonLink href={`/mis-mascotas/${pet.id}`} className={styles.white}>
              {t.seeMemory}
            </ButtonLink>
            {pet.candles ? <LightCandles animalId={pet.id} candles={pet.candles.count} lit={pet.candles.lit} /> : null}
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
        <span className={styles.ledge} aria-hidden="true" />
        <div className={styles.story}>
          <h2 className={styles.emptyTitle}>{t.emptyTitle}</h2>
          <p>{t.emptyText}</p>
        </div>
      </div>
    </div>
  );
}
