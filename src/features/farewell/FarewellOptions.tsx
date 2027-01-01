"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { SheetFoot } from "@/features/documents/Sheet";
import { footLink } from "@/features/forms/FormShell";
import phrase from "@/features/forms/Phrase.module.css";
import { type ArtKind, CareArt } from "@/features/health/CareArt";
import press from "@/features/register/Register.module.css";
import { usePress } from "@/features/register/use-press";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import { archiveAnimal } from "./actions";
import styles from "./Farewell.module.css";
import { Points } from "./Points";
import { themOf } from "./them";
import { useChange } from "./useChange";

type Leaving = Pick<AnimalDetail, "id" | "name" | "sex">;

/** «¿Max ya no está contigo?»: un enlace discreto al final de su perfil y de Editar. Pregunta si falleció o fue adoptado. */
export function FarewellOptions({ animal }: { animal: Leaving }) {
  const { id: animalId, name } = animal;
  const them = themOf(animal);
  const t = getMessages().farewell;
  const [open, setOpen] = useState(false);
  const [adopting, setAdopting] = useState(false);
  const { change, pending, error, clearError } = useChange();
  const died = usePress();
  const adopted = usePress();
  return (
    <>
      <button
        type="button"
        className={footLink}
        aria-haspopup="dialog"
        onClick={() => {
          setAdopting(false);
          clearError();
          setOpen(true);
        }}
      >
        {t.ask(name)}
      </button>
      <PetSheet
        open={open}
        wide={adopting}
        petId={animalId}
        art={adopting ? "house" : undefined}
        title={adopting ? t.adoptTitle(name) : t.what(name)}
        locked={pending}
        onClose={() => setOpen(false)}
      >
        {adopting ? (
          <div key="adopt" className={`${phrase.form} enter`}>
            <Points tiles items={t.adoptPoints(them)} icons={["images", "bookOpen", "bell", "undo"]} />
            {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
          </div>
        ) : (
          <div key="options" className={`${phrase.form} enter`}>
            <ul role="list" className={`${press.tiles} ${press.sheet} ${styles.choices}`}>
              <li>
                <Link href={`/mis-mascotas/${animalId}/despedir`} className={press.push} {...died}>
                  <Choice art="candle" label={t.died} hint={t.diedHint} />
                </Link>
              </li>
              <li>
                <button type="button" className={press.push} onClick={() => setAdopting(true)} {...adopted}>
                  <Choice art="house" label={t.adopted(them)} hint={t.adoptedHint} />
                </button>
              </li>
            </ul>
            <p className={styles.optionsNote}>{t.nothingLost}</p>
          </div>
        )}
        <SheetFoot>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            {getMessages().ui.cancel}
          </Button>
          {adopting ? (
            <Button
              loading={pending}
              loadingLabel={t.adopting}
              onClick={() => change(() => archiveAnimal(animalId), `/mis-mascotas/anteriores?adoptada=${animalId}`)}
            >
              {t.adopt(them)}
            </Button>
          ) : null}
        </SheetFoot>
      </PetSheet>
    </>
  );
}

function Choice({ art, label, hint }: { art: ArtKind; label: string; hint: string }) {
  return (
    <span className={`${press.face} ${styles.choice}`}>
      <span className={`${press.art} ${styles.choiceArt}`} aria-hidden="true">
        <CareArt kind={art} />
      </span>
      <b>{label}</b>
      <small>{hint}</small>
    </span>
  );
}
