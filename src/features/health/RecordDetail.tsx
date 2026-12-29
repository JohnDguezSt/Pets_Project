"use client";

import { type ReactNode, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block, Facts, InfoName } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import { LinkedDocuments } from "@/features/documents/LinkedDocuments";
import { SheetFoot, sheetColumns } from "@/features/documents/Sheet";
import { Points } from "@/features/farewell/Points";
import { getMessages } from "@/i18n";
import styles from "./RecordDetail.module.css";
import type { RecordView } from "./record-view";
import { type VoidAction, VoidDialog } from "./VoidDialog";

/** Un registro: sus datos, de dónde viene y sus documentos. Igual en la ventana y en su página. */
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
  const main = (
    <div className={styles.column}>
      <Block tone="tint">
        {record.words ? <p className={styles.words}>{record.words}</p> : null}
        <Facts
          rows={[
            ...(record.about ? [{ label: t.vaccine, value: <InfoName {...record.about} label={t.purpose(record.about.name)} /> }] : []),
            ...record.rows,
          ]}
        />
      </Block>
      <Block title={t.provenance} id="provenance-title">
        <Points
          items={[
            record.origin,
            ...(documents === "none"
              ? []
              : [record.documents.length > 0 ? t.withDocuments(record.documents.length) : t.noDocument]),
            corrections > 0 ? t.correctedTimes(corrections) : t.neverCorrected,
          ]}
          icons={documents === "none" ? ["user", "history"] : ["user", "fileText", "history"]}
        />
        {versions}
      </Block>
    </div>
  );
  return (
    <>
      {voided ? (
        <Alert tone="warning" title={t.voidedTitle} announce="polite">
          {record.voided}
        </Alert>
      ) : null}
      {documents === "none" ? (
        main
      ) : (
        <div className={sheetColumns}>
          {main}
          <LinkedDocuments
            animalId={animalId}
            petName={petName}
            documents={record.documents}
            canEdit={documents === "add"}
            attach={documents === "add" && !voided ? (onAttach ?? `registro=${record.id}`) : undefined}
            freshId={freshDocument}
          />
        </div>
      )}
      {onVoid ? (
        <>
          {voided ? null : (
            <SheetFoot apart>
              <Button variant="ghost" className={styles.danger} aria-haspopup="dialog" onClick={() => setVoiding(true)}>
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
          <VoidDialog kind={record.kind} action={onVoid} open={voiding && !voided} onClose={() => setVoiding(false)} />
        </>
      ) : null}
    </>
  );
}
