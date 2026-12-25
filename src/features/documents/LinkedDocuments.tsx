"use client";

import { type ReactNode, useState } from "react";
import split from "@/features/shell/Split.module.css";
import { getMessages } from "@/i18n";
import { AddDocument } from "./AddDocument";
import { DocumentCard } from "./DocumentCard";
import styles from "./Documents.module.css";
import { DocumentViewer } from "./DocumentViewer";
import type { DocumentView } from "./views";

/** Documentos de un registro o tratamiento, dentro de su detalle. */
export function LinkedDocuments({
  animalId,
  petName,
  documents,
  addQuery,
  freshId,
  canEdit = true,
  className,
  wideTitle,
  extra,
}: {
  animalId: string;
  petName: string;
  documents: DocumentView[];
  /** Dirección que deja elegido este registro en el formulario; sin ella no se puede adjuntar. */
  addQuery?: string;
  freshId?: string;
  canEdit?: boolean;
  className?: string;
  /** Título en escritorio, cuando la tarjeta lleva algo más. */
  wideTitle?: string;
  /** Otra acción junto a «Adjuntar documento» (solo escritorio). */
  extra?: ReactNode;
}) {
  const t = getMessages().documents;
  const [openId, setOpenId] = useState<string | null>(null);
  if (documents.length === 0 && !addQuery) return null;
  return (
    <section className={className ? `${styles.linked} ${className}` : styles.linked} aria-labelledby="linked-title">
      <h3 id="linked-title" className={styles.linkedTitle}>
        {wideTitle ? (
          <>
            <span className={split.phoneOnly}>{t.title}</span>
            <span className={split.wideOnly}>{wideTitle}</span>
          </>
        ) : (
          t.title
        )}
      </h3>
      {documents.length > 0 ? (
        <ul role="list" className={`${styles.list} enterList`}>
          {documents.map((item) => (
            <li key={item.id}>
              <DocumentCard item={item} fresh={item.id === freshId} hideLink onOpen={() => setOpenId(item.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.linkedEmpty}>{t.linkedEmpty}</p>
      )}
      {addQuery ? <AddDocument animalId={animalId} label={t.attach} icon="plus" variant="secondary" query={addQuery} /> : null}
      {extra ? <div className={split.wideOnly}>{extra}</div> : null}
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
