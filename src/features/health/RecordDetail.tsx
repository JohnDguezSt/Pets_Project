"use client";

import { type ReactNode, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, InfoName } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import { DocumentThumbs } from "@/features/documents/DocumentThumbs";
import { SheetFoot } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import styles from "./RecordDetail.module.css";
import type { RecordView } from "./record-view";
import { type VoidAction, VoidDialog } from "./VoidDialog";

/** Un registro: lo que sigue en grande, sus datos y sus documentos. Igual en la ventana y en su página. */
export function RecordDetail({
  animalId,
  petName,
  record,
  documents,
  freshDocument,
  onAttach,
  onVoid,
  correct,
  versions,
}: {
  animalId: string;
  petName: string;
  record: RecordView;
  /** Puede verlos solo su tutor; adjuntar, quien conserva la ficha. */
  documents: "none" | "read" | "add";
  freshDocument?: string;
  /** Adjuntar en la misma ventana; sin esto, lleva al formulario. */
  onAttach?: () => void;
  /** Sin permiso de corregir, no hay botones. */
  onVoid?: VoidAction;
  /** Corregir: su página, o en la misma ventana. */
  correct?: string | (() => void);
  /** Versiones anteriores, si se corrigió. */
  versions?: ReactNode;
}) {
  const t = getMessages().health.detail;
  const [voiding, setVoiding] = useState(false);
  const voided = record.voided !== null;
  const corrections = record.version - 1;
  const correctText = (
    <>
      <Icon name="pencil" />
      {t.correct}
    </>
  );
  return (
    <div className={styles.detail}>
      {voided ? (
        <Alert tone="warning" title={t.voidedTitle} announce="polite">
          {record.voided}
        </Alert>
      ) : null}
      {record.next ? (
        <div className={styles.next}>
          <Icon name="calendarCheck" />
          <p>
            <small>{record.next.past ? t.wasDue : t.dueAgain}</small>
            <b>{record.next.date}</b>
            {record.next.note ? <small>{record.next.note}</small> : null}
          </p>
        </div>
      ) : null}
      {record.words ? <p className={styles.words}>{record.words}</p> : null}
      <dl className={styles.rows}>
        {record.about ? (
          <div className={styles.row}>
            <Icon name="syringe" />
            <dt>{t.vaccine}</dt>
            <dd>
              <InfoName {...record.about} label={t.purpose(record.about.name)} />
            </dd>
          </div>
        ) : null}
        {record.rows
          .filter((row) => !row.big)
          .map((row) => (
            <div key={row.label} className={styles.row}>
              <Icon name={row.icon} />
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
      </dl>
      {documents === "none" ? null : (
        <DocumentThumbs
          animalId={animalId}
          petName={petName}
          documents={record.documents}
          canEdit={documents === "add"}
          attach={documents === "add" && !voided ? (onAttach ?? `registro=${record.id}`) : undefined}
          freshId={freshDocument}
        />
      )}
      <div className={styles.origin}>
        <InfoName
          name={t.provenance}
          label={t.provenanceOf}
          text={`${record.origin}. ${corrections > 0 ? t.correctedTimes(corrections) : t.neverCorrected}.`}
        />
        {versions}
      </div>
      {onVoid ? (
        <>
          {voided ? null : (
            <SheetFoot>
              <Button variant="dangerOutline" aria-haspopup="dialog" onClick={() => setVoiding(true)}>
                <Icon name="ban" />
                {t.void}
              </Button>
              {typeof correct === "string" ? (
                <ButtonLink href={correct}>{correctText}</ButtonLink>
              ) : (
                <Button onClick={correct}>{correctText}</Button>
              )}
            </SheetFoot>
          )}
          <VoidDialog kind={record.kind} petId={animalId} action={onVoid} open={voiding && !voided} onClose={() => setVoiding(false)} />
        </>
      ) : null}
    </div>
  );
}
