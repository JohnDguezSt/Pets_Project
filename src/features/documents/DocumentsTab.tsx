"use client";

import { startTransition, useState } from "react";
import { Icon } from "@/design-system/icons";
import { SwapMotion } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { AddDocument } from "./AddDocument";
import styles from "./Documents.module.css";
import { DocumentViewer } from "./DocumentViewer";
import type { DocumentsView, DocumentView } from "./views";

const FILTERS = ["all", "prescription", "study", "other"] as const;
type Filter = (typeof FILTERS)[number];

/** Pestaña «Documentos» del perfil (maqueta del hito 4): cartilla, ficha y lo demás en una lista. */
export function DocumentsTab({
  animalId,
  petName,
  documents,
  freshId,
}: {
  animalId: string;
  petName: string;
  documents: DocumentsView;
  /** El que se acaba de guardar: se resalta. */
  freshId?: string;
}) {
  const t = getMessages().documents;
  const { card, others, used, limit, almostFull } = documents;
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = [card, ...others].find((item) => item?.id === openId) ?? null;
  const shown = others.filter((item) => filter === "all" || item.kind === filter);

  if (!card && others.length === 0) {
    return (
      <div className={styles.tab}>
        <div className={styles.empty}>
          <span className={styles.fan} aria-hidden="true">
            <DrawnSheet kind="prescription" />
            <DrawnSheet kind="vaccination_card" />
            <DrawnSheet kind="study" />
          </span>
          <h3 className={styles.emptyTitle}>{t.emptyTitle}</h3>
          <p>{t.emptyText}</p>
          <AddDocument animalId={animalId} label={t.emptyCard} icon="camera" card />
          <AddDocument animalId={animalId} label={t.emptyOther} variant="ghost" />
        </div>
        <Report />
        <DocumentViewer animalId={animalId} petName={petName} document={null} onClose={() => setOpenId(null)} />
      </div>
    );
  }

  return (
    <div className={styles.tab}>
      <div className={styles.head}>
        <h3 className={styles.headTitle}>{t.title}</h3>
        <AddDocument animalId={animalId} label={t.add} icon="plus" className={styles.add} />
      </div>

      <div className={styles.top}>
        <div className={styles.tile}>
          {card?.sheets[0] ? <SheetThumb sheet={card.sheets[0]} /> : <DrawnSheet kind="vaccination_card" />}
          <div className={styles.tileText}>
            <h4 className={styles.tileTitle}>{t.cardTitle}</h4>
            <p>{card ? t.cardUpdated(card.contents, card.updated) : t.cardMissing}</p>
            {card ? (
              <Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setOpenId(card.id)}>
                {t.cardOpen}
              </Button>
            ) : (
              <AddDocument animalId={animalId} label={t.cardAdd} variant="secondary" size="sm" card />
            )}
          </div>
        </div>
        <Report />
      </div>

      {almostFull ? (
        <p className={styles.almostFull}>
          <Icon name="warning" />
          <span>{t.almostFull(used, limit)}</span>
        </p>
      ) : null}

      {others.length > 0 ? (
        <div role="group" aria-label={t.filterLabel} className={styles.filters}>
          {FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              className={styles.filter}
              aria-pressed={filter === value}
              onClick={() => startTransition(() => setFilter(value))}
            >
              {t.filters[value]}
            </button>
          ))}
        </div>
      ) : null}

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
          <p className={styles.none}>
            <Icon name="info" />
            <span>{others.length > 0 ? t.noneOfKind : t.noneYet}</span>
          </p>
        )}
      </SwapMotion>

      <p className={styles.privacy}>
        <Icon name="lock" size="sm" />
        {t.usage(used, limit)}
      </p>

      <DocumentViewer animalId={animalId} petName={petName} document={opened} onClose={() => setOpenId(null)} />
    </div>
  );
}

function DocumentCard({ item, fresh, onOpen }: { item: DocumentView; fresh: boolean; onOpen: () => void }) {
  return (
    <button type="button" className={styles.card} data-fresh={fresh || undefined} aria-haspopup="dialog" onClick={onOpen}>
      <SheetThumb sheet={item.sheets[0]} />
      <span className={styles.cardText}>
        <b className={styles.cardTitle}>{item.title}</b>
        {item.detail ? <span>{item.detail}</span> : null}
        <span>{item.contents}</span>
      </span>
      <Icon name="chevronRight" className={styles.chevron} />
    </button>
  );
}

function SheetThumb({ sheet }: { sheet: DocumentView["sheets"][number] | undefined }) {
  if (sheet?.thumbnail) {
    // Hoja privada: no pasa por la optimización de Next.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={sheet.thumbnail} alt="" loading="lazy" className={styles.thumb} />;
  }
  return (
    <span className={styles.pdf}>
      <Icon name="fileText" />
      {getMessages().documents.pdf}
    </span>
  );
}

/** Ficha en PDF: llega en el último paso del hito 4. */
function Report() {
  const t = getMessages().documents;
  return (
    <div className={styles.tile} data-tone="report">
      <span className={styles.pdf}>
        <Icon name="stethoscope" />
      </span>
      <div className={styles.tileText}>
        <h4 className={styles.tileTitle}>{t.reportTitle}</h4>
        <p>{t.reportText}</p>
        <span className={styles.soon}>{getMessages().health.soonTag}</span>
      </div>
    </div>
  );
}

/** Hoja dibujada, para cuando todavía no hay ninguna foto. */
function DrawnSheet({ kind }: { kind: "vaccination_card" | "prescription" | "study" }) {
  return (
    <span className={styles.drawn} data-kind={kind} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
