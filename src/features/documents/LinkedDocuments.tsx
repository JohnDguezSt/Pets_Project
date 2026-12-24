"use client";

import { useState } from "react";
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
}: {
  animalId: string;
  petName: string;
  documents: DocumentView[];
  /** Dirección que deja elegido este registro en el formulario; sin ella no se puede adjuntar. */
  addQuery?: string;
  freshId?: string;
  canEdit?: boolean;
}) {
  const t = getMessages().documents;
  const [openId, setOpenId] = useState<string | null>(null);
  if (documents.length === 0 && !addQuery) return null;
  return (
    <section className={styles.linked} aria-labelledby="linked-title">
      <h3 id="linked-title" className={styles.linkedTitle}>
        {t.title}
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
