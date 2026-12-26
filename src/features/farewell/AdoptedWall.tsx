"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { Block } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { Sheet, sheetColumns, SheetFoot } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import styles from "./Adopted.module.css";
import type { Adopted } from "./past";
import { Points } from "./Points";
import { Polaroid } from "./Polaroid";
import { RestoreButton } from "./RestoreButton";

/** Las fotos colgadas; al tocar una se puede ver su ficha o traerla de vuelta. */
export function HungPhotos({ pets, label, small = false }: { pets: readonly Adopted[]; label: string; small?: boolean }) {
  const t = getMessages().farewell.past;
  const [chosen, setChosen] = useState<Adopted | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <ul role="list" aria-label={label} className={styles.hung} data-small={small || undefined}>
        {pets.map((pet) => (
          <li key={pet.id} className={styles.place}>
            <button
              type="button"
              className={styles.photo}
              aria-haspopup="dialog"
              onClick={() => {
                setChosen(pet);
                setOpen(true);
              }}
            >
              <Polaroid pet={pet} />
            </button>
          </li>
        ))}
      </ul>
      <Sheet open={open} wide tone="adopted" icon="heartHouse" title={chosen?.name ?? ""} onClose={() => setOpen(false)}>
        {chosen ? (
          <>
            <div className={sheetColumns}>
              <Polaroid pet={chosen} />
              <Block tone="adopted">
                {chosen.sinceDay ? <p className={styles.toldTitle}>{t.adoptedOn(chosen.them, chosen.sinceDay)}</p> : null}
                <Points items={t.copyPoints} icons={["bookOpen", "eye", "undo"]} />
              </Block>
            </div>
            <SheetFoot>
              <RestoreButton animalId={chosen.id} name={chosen.name} variant="ghost" />
              <ButtonLink href={`/mis-mascotas/${chosen.id}`}>{t.seeRecord}</ButtonLink>
            </SheetFoot>
          </>
        ) : null}
      </Sheet>
    </>
  );
}

/** Uno solo: su foto grande y, al lado, qué se conserva. */
export function OneAdopted({ pet }: { pet: Adopted }) {
  const t = getMessages().farewell.past;
  return (
    <section className={styles.one} aria-label={t.adopted}>
      <div className={styles.place}>
        <span className={styles.photo}>
          <Polaroid pet={pet} />
        </span>
      </div>
      <div className={styles.story}>
        <h2 className={styles.storyName}>{pet.name}</h2>
        {pet.sinceDay ? <p className={styles.storySince}>{t.newHomeSince(pet.sinceDay)}</p> : null}
        <p>{t.yourCopy(pet.them)}</p>
        <div className={styles.actions}>
          <ButtonLink href={`/mis-mascotas/${pet.id}`} className={styles.white}>
            {t.seeRecord}
          </ButtonLink>
          <RestoreButton animalId={pet.id} name={pet.name} className={styles.outline} />
        </div>
      </div>
    </section>
  );
}

/** Todavía nadie: qué es esta pared y cómo se llena. */
export function NoAdopted() {
  const t = getMessages().farewell.past;
  return (
    <div className={styles.one}>
      <div className={styles.place} aria-hidden="true">
        <span className={styles.photo}>
          <span className={styles.vacant}>
            <span>
              <Icon name="heartHouse" />
            </span>
            {t.yourPhoto}
          </span>
        </span>
      </div>
      <div className={styles.story}>
        <h2 className={styles.emptyTitle}>{t.noAdoptedTitle}</h2>
        <p>{t.noAdoptedText}</p>
        <div className={styles.actions}>
          <ButtonLink href="/mis-mascotas" className={styles.white}>
            {t.noAdoptedAction}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}

/** El zócalo de la pared. */
export const Skirting = () => <span className={styles.skirting} aria-hidden="true" />;
