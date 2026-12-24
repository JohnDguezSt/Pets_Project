"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import styles from "./Adopted.module.css";
import type { Adopted } from "./past";
import { Points } from "./Points";
import { Polaroid, PolaroidPhoto, Seal } from "./Polaroid";
import { RestoreButton } from "./RestoreButton";

const t = getMessages().farewell.past;

/** Las fotos colgadas; al tocar una se puede ver su ficha o traerla de vuelta. */
export function HungPhotos({ pets, label, small = false }: { pets: readonly Adopted[]; label: string; small?: boolean }) {
  const [chosen, setChosen] = useState<Adopted | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <ul role="list" aria-label={label} className={styles.hung} data-small={small || undefined}>
        {pets.map((pet) => (
          <li key={pet.id} className={styles.place}>
            <button
              type="button"
              className={styles.polaroid}
              data-big={small ? undefined : ""}
              aria-haspopup="dialog"
              onClick={() => {
                setChosen(pet);
                setOpen(true);
              }}
            >
              <PolaroidPhoto pet={pet} sizes={small ? "10rem" : "(width >= 64rem) 18rem, 10rem"} />
              {small ? <span className={styles.stamp}>{t.seal(pet.them)}</span> : <Seal them={pet.them} since={pet.since} />}
              <span className={styles.name}>{pet.name}</span>
              <span className={styles.since}>{small ? pet.since : t.newHome}</span>
            </button>
          </li>
        ))}
      </ul>
      <Sheet open={open} wide title={chosen?.name ?? ""} onClose={() => setOpen(false)}>
        {chosen ? (
          <>
            <div className={styles.told}>
              <Polaroid pet={chosen} />
              <div className={styles.toldText}>
                {chosen.sinceDay ? <p className={styles.toldTitle}>{t.adoptedOn(chosen.them, chosen.sinceDay)}</p> : null}
                <Points items={t.copyPoints} />
              </div>
            </div>
            <div className={styles.choices}>
              <RestoreButton animalId={chosen.id} variant="secondary" />
              <ButtonLink href={`/mis-mascotas/${chosen.id}`}>{t.seeRecord}</ButtonLink>
            </div>
          </>
        ) : null}
      </Sheet>
    </>
  );
}

/** Uno solo: su foto grande y, al lado, qué se conserva. */
export function OneAdopted({ pet }: { pet: Adopted }) {
  return (
    <section className={styles.one} aria-label={t.adopted}>
      <div className={styles.hung} data-alone="">
        <div className={styles.place}>
          <Polaroid pet={pet} caption />
        </div>
      </div>
      <div className={styles.story}>
        <h2 className={styles.storyName}>{pet.name}</h2>
        {pet.sinceDay ? <p className={styles.storySince}>{t.newHomeSince(pet.sinceDay)}</p> : null}
        <p className={styles.storyText}>{t.yourCopy(pet.them)}</p>
        <div className={styles.actions}>
          <ButtonLink href={`/mis-mascotas/${pet.id}`} block="mobile">
            {t.seeRecord}
          </ButtonLink>
          <RestoreButton animalId={pet.id} variant="secondary" block="mobile" />
        </div>
      </div>
    </section>
  );
}

/** Todavía nadie: qué es esta pared y cómo se llena. */
export function NoAdopted() {
  return (
    <div>
      <div className={styles.hung} data-alone="" aria-hidden="true">
        <div className={styles.place}>
          <span className={styles.polaroid} data-big="">
            <span className={styles.photo} data-vacant="">
              <Icon name="heartHouse" />
            </span>
            <span className={styles.name}>{t.yourPhoto}</span>
            <span className={styles.since}>{t.newHome}</span>
          </span>
        </div>
      </div>
      <div className={styles.story} data-center="">
        <h2 className={styles.emptyTitle}>{t.noAdoptedTitle}</h2>
        <p className={styles.storyText}>{t.noAdoptedText}</p>
        <ButtonLink href="/mis-mascotas" block="mobile">
          {t.noAdoptedAction}
        </ButtonLink>
      </div>
    </div>
  );
}

/** El zócalo de la pared. */
export const Skirting = () => <span className={styles.skirting} aria-hidden="true" />;
