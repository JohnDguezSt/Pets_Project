"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { AddDocument } from "./AddDocument";
import styles from "./DocumentThumbs.module.css";
import { DocumentViewer } from "./DocumentViewer";
import type { DocumentView } from "./views";

/** Los documentos de un registro, en miniatura: al tocar uno se abre en grande. */
export function DocumentThumbs({
  animalId,
  petName,
  documents,
  attach,
  freshId,
  canEdit,
}: {
  animalId: string;
  petName: string;
  documents: readonly DocumentView[];
  /** Adjuntar: lo que el formulario ya trae elegido («registro=…»), o qué hacer aquí mismo. Sin esto, no se puede. */
  attach?: string | (() => void);
  freshId?: string;
  canEdit: boolean;
}) {
  const t = getMessages().documents;
  const [openId, setOpenId] = useState<string | null>(null);
  const add = (
    <>
      <Icon name="plus" />
      {t.attach}
    </>
  );
  if (documents.length === 0 && !attach) return null;
  return (
    <section aria-labelledby="linked-title" className={styles.documents}>
      <h3 id="linked-title">{t.title}</h3>
      <ul role="list" className={`${styles.list} enterList`}>
        {documents.map((item) => {
          const thumbnail = item.sheets[0]?.thumbnail;
          return (
            <li key={item.id}>
              <button type="button" className={styles.item} data-fresh={item.id === freshId || undefined} aria-haspopup="dialog" onClick={() => setOpenId(item.id)}>
                <span className={styles.sheet}>
                  {thumbnail ? (
                    // La sirve la app, privada y a su medida.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbnail} alt="" loading="lazy" />
                  ) : (
                    <Icon name="filePdf" />
                  )}
                </span>
                {item.title}
              </button>
            </li>
          );
        })}
        {attach ? (
          <li>
            {typeof attach === "string" ? (
              <AddDocument animalId={animalId} query={attach} className={styles.add}>
                {add}
              </AddDocument>
            ) : (
              <button type="button" className={styles.add} onClick={attach}>
                {add}
              </button>
            )}
          </li>
        ) : null}
      </ul>
      <DocumentViewer
        animalId={animalId}
        petName={petName}
        document={documents.find((item) => item.id === openId) ?? null}
        canEdit={canEdit}
        onClose={() => setOpenId(null)}
      />
    </section>
  );
}
