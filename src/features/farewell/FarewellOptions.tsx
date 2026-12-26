"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { speciesIcon } from "@/features/animals/species-icon";
import { Sheet, sheetColumns, sheetFace, SheetFoot } from "@/features/documents/Sheet";
import { footLink } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import { archiveAnimal } from "./actions";
import styles from "./Farewell.module.css";
import { Points } from "./Points";
import { Polaroid } from "./Polaroid";
import { themOf } from "./them";
import { useChange } from "./useChange";

type Leaving = Pick<AnimalDetail, "id" | "name" | "sex" | "careGroup" | "photoUrl">;

/** «¿Max ya no está contigo?»: un enlace discreto al final de su perfil y de Editar. Pregunta si falleció o fue adoptado. */
export function FarewellOptions({ animal }: { animal: Leaving }) {
  const { id: animalId, name } = animal;
  const them = themOf(animal);
  const t = getMessages().farewell;
  const [open, setOpen] = useState(false);
  const [adopting, setAdopting] = useState(false);
  const { change, pending, error, clearError } = useChange();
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
      <Sheet
        open={open}
        wide={adopting}
        title={adopting ? t.adoptTitle(name) : t.what(name)}
        tone={adopting ? "adopted" : "panel"}
        icon={adopting ? "heartHouse" : undefined}
        lead={adopting ? undefined : <PetPhoto id={animalId} name={name} url={animal.photoUrl} className={sheetFace} />}
        locked={pending}
        onClose={() => setOpen(false)}
      >
        {adopting ? (
          <div key="adopt" className={`${sheetColumns} enter`}>
            <Polaroid pet={{ name, icon: speciesIcon(animal.careGroup), photo: animal.photoUrl, photoLarge: null, them, since: null }} />
            <Block tone="adopted">
              <Points items={t.adoptPoints(them)} icons={["images", "bookOpen", "bell", "undo"]} />
              {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
            </Block>
          </div>
        ) : (
          <div key="options" className="enter">
            <div className={styles.options}>
              <Link href={`/mis-mascotas/${animalId}/despedir`} className={styles.option}>
                <span className={styles.optionIcon}>
                  <Icon name="heart" />
                </span>
                <b>{t.died}</b>
                {t.diedHint}
              </Link>
              <button type="button" className={styles.option} data-kind="adopted" onClick={() => setAdopting(true)}>
                <span className={styles.optionIcon}>
                  <Icon name="heartHouse" />
                </span>
                <b>{t.adopted(them)}</b>
                {t.adoptedHint}
              </button>
            </div>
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
      </Sheet>
    </>
  );
}
