"use client";

import { useState } from "react";
import { Alert } from "@/design-system/patterns";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { speciesIcon } from "@/features/animals/species-icon";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import { archiveAnimal } from "./actions";
import adopted from "./Adopted.module.css";
import styles from "./Farewell.module.css";
import { Points } from "./Points";
import { SheetOption } from "./SheetOption";
import { Polaroid } from "./Polaroid";
import { themOf } from "./them";
import { useChange } from "./useChange";

type Leaving = Pick<AnimalDetail, "id" | "name" | "sex" | "careGroup" | "photoUrl">;

/**
 * «¿Max ya no está contigo?», para despedirlo o decir que fue adoptado: una tarjeta al final de
 * Editar (`card`), un enlace discreto al final del Resumen (`link`) o bajo la
 * tarjeta de Editar en escritorio (`aside`).
 */
export function FarewellOptions({ animal, look }: { animal: Leaving; look: "card" | "link" | "aside" }) {
  const { id: animalId, name } = animal;
  const them = themOf(animal);
  const t = getMessages().farewell;
  const [open, setOpen] = useState(false);
  const [adopting, setAdopting] = useState(false);
  const { change, pending, error, clearError } = useChange();
  const start = () => {
    setAdopting(false);
    clearError();
    setOpen(true);
  };
  return (
    <>
      {look !== "card" ? (
        <button type="button" className={styles.quiet} data-center={look === "link" ? "" : undefined} aria-haspopup="dialog" onClick={start}>
          {look === "aside" ? <Icon name="heart" /> : null}
          {t.ask(name)}
        </button>
      ) : (
        <section className={`${styles.card} ${styles.ask}`}>
          <h2 className={styles.cardTitle}>{t.ask(name)}</h2>
          <p className={styles.muted}>{t.askText(them)}</p>
          <div className={styles.actions}>
            <Button variant="secondary" aria-haspopup="dialog" onClick={start}>
              {t.options}
            </Button>
          </div>
        </section>
      )}
      <Sheet open={open} wide={adopting} title={adopting ? t.adoptTitle(name) : t.what(name)} locked={pending} onClose={() => setOpen(false)}>
        {adopting ? (
          <div key="adopt" className={`${styles.stack} enter`}>
            <div className={adopted.told}>
              <Polaroid pet={{ name, icon: speciesIcon(animal.careGroup), photo: animal.photoUrl, photoLarge: null, them, since: null }} />
              <Points items={t.adoptPoints(them)} />
            </div>
            {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
            <div className={adopted.choices}>
              <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
                {getMessages().ui.cancel}
              </Button>
              <Button
                loading={pending}
                loadingLabel={t.adopting}
                onClick={() => change(() => archiveAnimal(animalId), `/mis-mascotas/anteriores?adoptada=${animalId}`)}
              >
                {t.adopt(them)}
              </Button>
            </div>
          </div>
        ) : (
          <div key="options" className={`${styles.stack} enter`}>
            <SheetOption href={`/mis-mascotas/${animalId}/despedir`} icon="flame" tone="amber" label={t.died} hint={t.diedHint} />
            <SheetOption icon="heartHouse" tone="blue" label={t.adopted(them)} hint={t.adoptedHint} onClick={() => setAdopting(true)} />
          </div>
        )}
      </Sheet>
    </>
  );
}
