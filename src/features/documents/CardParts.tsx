"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { FormButton } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import { AddDocument } from "./AddDocument";
import styles from "./Card.module.css";
import { documentFiles, download } from "./document-files";
import { DocumentViewer } from "./DocumentViewer";
import type { DocumentView } from "./views";

/** Las hojas de la cartilla, cuadradas y completas; al tocar una se abre en grande. */
export function CardSheets({
  animalId,
  petName,
  card,
  dates,
  canEdit,
  canAdd,
}: {
  animalId: string;
  petName: string;
  card: DocumentView;
  /** Cuándo se agregó cada hoja. */
  dates: readonly string[];
  canEdit: boolean;
  canAdd: boolean;
}) {
  const t = getMessages().documents;
  const [opened, setOpened] = useState<number | null>(null);
  /** Se conserva mientras la ventana se cierra. */
  const [last, setLast] = useState(0);
  return (
    <>
      <ul role="list" className={`${styles.sheets} enterList`}>
        {card.sheets.map((sheet, index) => (
          <li key={sheet.id}>
            <button
              type="button"
              className={styles.sheet}
              aria-haspopup="dialog"
              onClick={() => {
                setLast(index);
                setOpened(index);
              }}
            >
              <span className={styles.frame}>
                {sheet.thumbnail ? (
                  // Hoja privada: no pasa por la optimización de Next.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={sheet.thumbnail} alt="" loading="lazy" />
                ) : (
                  <span className={styles.pdf}>
                    <Icon name="filePdf" />
                    {t.pdf}
                  </span>
                )}
              </span>
              <b>{t.form.sheet(index + 1)}</b>
              <small>{dates[index]}</small>
            </button>
          </li>
        ))}
        {canAdd ? (
          <li>
            <AddDocument animalId={animalId} query="tipo=cartilla" className={styles.add}>
              <span className={styles.addIcon}>
                <Icon name="plus" />
              </span>
              {t.form.another}
            </AddDocument>
          </li>
        ) : null}
      </ul>
      <DocumentViewer
        animalId={animalId}
        petName={petName}
        document={opened === null ? null : card}
        startAt={last}
        canEdit={canEdit}
        onClose={() => setOpened(null)}
      />
    </>
  );
}

/** Todas las hojas en un PDF. */
export function CardDownload({ card, petName }: { card: DocumentView; petName: string }) {
  const t = getMessages().documents;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const start = async () => {
    setBusy(true);
    setFailed(false);
    try {
      download(await documentFiles(card, petName));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <FormButton look="outline" busy={busy} pendingLabel={t.viewer.preparing} onClick={() => void start()}>
        <Icon name="download" />
        {t.cardPage.download}
      </FormButton>
      {failed ? (
        <p role="alert" className={styles.failed}>
          {t.viewer.fileFailed}
        </p>
      ) : null}
    </>
  );
}
