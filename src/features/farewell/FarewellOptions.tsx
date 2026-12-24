"use client";

import { useState } from "react";
import { Alert } from "@/design-system/patterns";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import { archiveAnimal } from "./actions";
import styles from "./Farewell.module.css";
import { Points } from "./Points";
import { SheetOption } from "./SheetOption";
import type { Them } from "./them";
import { useChange } from "./useChange";

/**
 * «¿Max ya no está contigo?», para despedir o archivar: una tarjeta al final de
 * Editar (`card`), un enlace discreto al final del Resumen (`link`) o bajo la
 * tarjeta de Editar en escritorio (`aside`).
 */
export function FarewellOptions({ animalId, name, them, look }: { animalId: string; name: string; them: Them; look: "card" | "link" | "aside" }) {
  const t = getMessages().farewell;
  const [open, setOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const { change, pending, error, clearError } = useChange();
  const start = () => {
    setArchiving(false);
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
      <Sheet open={open} title={archiving ? t.archiveTitle(name) : t.what(name)} locked={pending} onClose={() => setOpen(false)}>
        {archiving ? (
          <div key="archive" className={`${styles.stack} enter`}>
            <Points items={t.archivePoints(them)} />
            {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
            <div className={styles.stack}>
              <Button
                block
                loading={pending}
                loadingLabel={t.archiving}
                onClick={() => change(() => archiveAnimal(animalId), `/mis-mascotas/anteriores?archivada=${animalId}`)}
              >
                {t.archive}
              </Button>
              <Button variant="secondary" block disabled={pending} onClick={() => setOpen(false)}>
                {getMessages().ui.cancel}
              </Button>
            </div>
          </div>
        ) : (
          <div key="options" className={`${styles.stack} enter`}>
            <SheetOption href={`/mis-mascotas/${animalId}/despedir`} icon="heart" tone="violet" label={t.died} hint={t.diedHint} />
            <SheetOption icon="archive" tone="teal" label={t.leftHome} hint={t.leftHomeHint(them)} onClick={() => setArchiving(true)} />
          </div>
        )}
      </Sheet>
    </>
  );
}
