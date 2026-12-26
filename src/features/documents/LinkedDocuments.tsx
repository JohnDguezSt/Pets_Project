"use client";

import { type ReactNode, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Block, type BlockTone } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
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
  attach,
  freshId,
  canEdit = true,
  tone = "accent",
  title = getMessages().documents.title,
  children,
}: {
  animalId: string;
  petName: string;
  documents: DocumentView[];
  /** Adjuntar: lo que el formulario ya trae elegido («registro=…»), o qué hacer aquí mismo. Sin esto, no se puede. */
  attach?: string | (() => void);
  freshId?: string;
  canEdit?: boolean;
  tone?: BlockTone;
  title?: string;
  /** Otra acción junto a «Adjuntar». */
  children?: ReactNode;
}) {
  const t = getMessages().documents;
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <Block tone={tone} title={title} id="linked-title">
      {documents.length > 0 ? (
        <ul role="list" className={`${styles.list} enterList`}>
          {documents.map((item) => (
            <li key={item.id}>
              <DocumentCard item={item} fresh={item.id === freshId} hideLink onOpen={() => setOpenId(item.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.linkedEmpty}>{attach ? t.linkedEmpty : t.noneSaved}</p>
      )}
      {typeof attach === "string" ? (
        <AddDocument animalId={animalId} label={t.attach} icon="plus" variant="secondary" query={attach} />
      ) : attach ? (
        <Button variant="secondary" onClick={attach}>
          <Icon name="plus" />
          {t.attach}
        </Button>
      ) : null}
      {children}
      <DocumentViewer
        animalId={animalId}
        petName={petName}
        document={documents.find((item) => item.id === openId) ?? null}
        canEdit={canEdit}
        onClose={() => setOpenId(null)}
      />
    </Block>
  );
}
