"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { Chips, SwapMotion } from "@/design-system/patterns";
import { ArtDot } from "@/features/health/EntryRow";
import { getMessages } from "@/i18n";
import { AddDocument } from "./AddDocument";
import { DocumentCard } from "./DocumentCard";
import styles from "./Documents.module.css";
import { DocumentViewer } from "./DocumentViewer";
import type { DocumentsView } from "./views";

const FILTERS = ["all", "prescription", "study", "other"] as const;
type Filter = (typeof FILTERS)[number];

/** Pestaña «Documentos» del perfil: cartilla, ficha y lo demás en una lista. */
export function DocumentsTab({
  animalId,
  petName,
  documents,
  freshId,
  canEdit = true,
  report = true,
}: {
  animalId: string;
  petName: string;
  documents: DocumentsView;
  /** El que se acaba de guardar: se resalta. */
  freshId?: string;
  /** Puede agregar, cambiar y eliminar; si no, solo consulta. */
  canEdit?: boolean;
  /** Ofrece la ficha en PDF (solo de una mascota activa). */
  report?: boolean;
}) {
  const t = getMessages().documents;
  const { card, others, used, limit, almostFull } = documents;
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = [card, ...others].find((item) => item?.id === openId) ?? null;
  const shown = others.filter((item) => filter === "all" || item.kind === filter);

  if (!canEdit && !card && others.length === 0) return <p className={styles.nothing}>{t.noneSaved}</p>;

  const cardContent = (
    <>
      <ArtDot icon="bookOpen" large />
      <span>
        <b className={styles.tileTitle}>{t.cardTitle}</b>
        {card ? t.cardUpdated(card.contents, card.updated) : t.cardMissing}
      </span>
    </>
  );
  return (
    <div className={styles.tab}>
      <div className={styles.head}>
        <h3 className={styles.headTitle}>{t.title}</h3>
        {canEdit ? (
          <AddDocument
            animalId={animalId}
            label={t.add}
            icon="plus"
            size="sm"
            // Lo primero que se guarda suele ser su cartilla.
            query={card || others.length > 0 ? undefined : "tipo=cartilla"}
          />
        ) : null}
      </div>

      <div className={styles.top}>
        {card ? (
          <button type="button" className={styles.tile} aria-haspopup="dialog" onClick={() => setOpenId(card.id)}>
            {cardContent}
          </button>
        ) : canEdit ? (
          <AddDocument animalId={animalId} query="tipo=cartilla" className={styles.tile}>
            {cardContent}
          </AddDocument>
        ) : null}
        {report ? (
          <Link href={`/mis-mascotas/${animalId}/ficha`} className={styles.tile} data-tone="report">
            <ArtDot icon="stethoscope" large />
            <span>
              <b className={styles.tileTitle}>{t.reportTitle}</b>
              {t.reportText}
            </span>
          </Link>
        ) : null}
      </div>

      {almostFull ? (
        <p className={styles.almostFull}>
          <Icon name="warning" />
          <span>{t.almostFull(used, limit)}</span>
        </p>
      ) : null}

      {others.length > 0 ? (
        <>
          <Chips
            label={t.filterLabel}
            options={FILTERS.map((kind) => ({ value: kind, label: t.filters[kind] }))}
            value={filter}
            onChange={setFilter}
          />
          <SwapMotion key={filter}>
            {shown.length > 0 ? (
              <ul role="list" className={`${styles.list} enterList`}>
                {shown.map((item) => (
                  <li key={item.id}>
                    <DocumentCard item={item} fresh={item.id === freshId} onOpen={() => setOpenId(item.id)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.nothing}>{canEdit ? t.noneOfKind : t.noneSaved}</p>
            )}
          </SwapMotion>
        </>
      ) : null}

      <p className={styles.privacy}>
        <Icon name="lock" size="sm" />
        {t.usage(used, limit)}
      </p>

      <DocumentViewer animalId={animalId} petName={petName} document={opened} canEdit={canEdit} onClose={() => setOpenId(null)} />
    </div>
  );
}
