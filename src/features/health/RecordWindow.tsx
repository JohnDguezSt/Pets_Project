"use client";

import Link from "next/link";
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import type { DocumentKind } from "@/domain/documents/documents";
import { isWide } from "@/features/animals/useFormPhoto";
import { DocumentForm } from "@/features/documents/DocumentForm";
import { LinkedDocuments } from "@/features/documents/LinkedDocuments";
import { leavePendingFiles } from "@/features/documents/pending-files";
import { Sheet } from "@/features/documents/Sheet";
import { DropZone } from "@/features/documents/SourceOptions";
import { getMessages } from "@/i18n";
import { correctHealthHere, voidHealthHere } from "./actions";
import { HealthForm } from "./HealthForm";
import { KindDot } from "./HealthParts";
import type { RecordView } from "./record-view";
import styles from "./RecordWindow.module.css";
import { VoidDialog } from "./VoidDialog";

/** Lo que muestra la ventana. Al corregir recuerda la versión: cuando llega otra, ya se guardó. */
type Mode = { name: "view"; notice?: string } | { name: "correct"; version: number } | { name: "attach" };

const VIEW: Mode = { name: "view" };

/**
 * Ver, corregir y anular una vacuna, un peso o una nota sin salir de la
 * pantalla (maqueta de escritorio). Los enlaces a los registros siguen siendo
 * enlaces (teléfono, otra pestaña del navegador); en escritorio abren la ventana.
 */
export function RecordWindow({
  animalId,
  name,
  records,
  today,
  suggestions,
  placeholders,
  canEdit,
  documents,
  children,
}: {
  animalId: string;
  name: string;
  records: RecordView[];
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  suggestions: readonly string[];
  /** Nombres que propone la app para un documento, por tipo. */
  placeholders: Record<DocumentKind, string>;
  /** Puede corregir y anular. */
  canEdit: boolean;
  /** Puede verlos solo su tutor; adjuntar, quien conserva la ficha. */
  documents: "none" | "read" | "add";
  children: ReactNode;
}) {
  const t = getMessages().health;
  const [open, setOpen] = useState(false);
  /** Se conserva al cerrar, para que la ventana no se vacíe mientras se va. */
  const [id, setId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(VIEW);
  const record = records.find((item) => item.id === id);
  if (record && mode.name === "correct" && mode.version !== record.version) {
    setMode({ name: "view", notice: t.notices.corrected });
  }

  // Al cambiar de contenido, el botón que tenía el foco ya no está.
  const panel = useRef<HTMLDivElement>(null);
  const shown = `${mode.name}${record?.voided ? "voided" : ""}`;
  const before = useRef({ id, shown });
  useEffect(() => {
    if (before.current.id === id && before.current.shown !== shown) panel.current?.focus();
    before.current = { id, shown };
  }, [id, shown]);

  // Antes de que el enlace cambie de pantalla. Con Ctrl, Mayús o el botón central, abre su página como siempre.
  const onClickCapture = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !isWide()) return;
    const href = event.target instanceof Element ? event.target.closest("a")?.getAttribute("href") : null;
    const found = records.find((item) => href === `/mis-mascotas/${animalId}/registros/${item.id}`);
    if (!found) return;
    event.preventDefault();
    setId(found.id);
    setMode(VIEW);
    setOpen(true);
  };

  const titleOf = (item: RecordView) =>
    ({ view: item.title, correct: t.correctTitle[item.kind], attach: getMessages().documents.attach })[mode.name];

  return (
    <>
      <div className={styles.around} onClickCapture={onClickCapture}>
        {children}
      </div>
      <Sheet
        open={open}
        wide="md"
        title={record ? titleOf(record) : ""}
        lead={record ? <KindDot kind={record.kind} voided={record.voided !== null} /> : null}
        onClose={() => setOpen(false)}
      >
        {record ? (
          <div ref={panel} key={`${record.id}${mode.name}`} tabIndex={-1} className={`${styles.panel} enter`}>
            {mode.name === "correct" ? (
              <HealthForm
                kind={record.kind}
                action={correctHealthHere.bind(null, record.id, record.kind)}
                today={today}
                suggestions={suggestions}
                initialValues={record.values}
                submitLabel={t.saveCorrection}
                inWindow={{ onCancel: () => setMode(VIEW) }}
              />
            ) : mode.name === "attach" ? (
              <DocumentForm
                animalId={animalId}
                name={name}
                today={today}
                hasCard={false}
                initialKind="other"
                links={[]}
                initialLink={`registro:${record.id}`}
                origin={`/mis-mascotas/${animalId}/registros/${record.id}`}
                placeholders={placeholders}
                inWindow={{
                  stays: true,
                  onCancel: () => setMode(VIEW),
                  onSaved: () => setMode({ name: "view", notice: getMessages().documents.saved }),
                }}
              />
            ) : (
              <Detail
                animalId={animalId}
                name={name}
                record={record}
                notice={mode.name === "view" ? mode.notice : undefined}
                documents={documents}
                onFiles={(files) => {
                  leavePendingFiles(files);
                  setMode({ name: "attach" });
                }}
              />
            )}
            {mode.name === "view" && canEdit ? (
              // Sigue montado al anular: su ventana se cierra con su animación.
              <div className={styles.foot} data-empty={record.voided !== null || undefined}>
                <VoidDialog action={voidHealthHere.bind(null, record.id)} voided={record.voided !== null} />
                {record.voided ? null : (
                  <Button onClick={() => setMode({ name: "correct", version: record.version })}>
                    <Icon name="pencil" />
                    {t.detail.correct}
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

function Detail({
  animalId,
  name,
  record,
  notice,
  documents,
  onFiles,
}: {
  animalId: string;
  name: string;
  record: RecordView;
  notice?: string;
  documents: "none" | "read" | "add";
  onFiles: (files: File[]) => void;
}) {
  const t = getMessages().health.detail;
  const attach =
    documents === "add" && !record.voided ? (
      <DropZone compact title={t.window.attach} hint={t.window.attachHint[record.kind]} onFiles={onFiles} />
    ) : null;
  const attached = documents !== "none" && record.documents.length > 0;
  return (
    <>
      {notice && !record.voided ? (
        <Alert tone="success" announce="polite">
          {notice}
        </Alert>
      ) : null}
      {record.voided ? (
        <Alert tone="warning" title={t.voidedTitle} announce="polite">
          {record.voided}
        </Alert>
      ) : null}
      <div className={styles.columns}>
        <div className={styles.data}>
          <dl className={styles.rows}>
            {record.rows.map((row) => (
              <div key={row.label} className={styles.row}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          {record.version > 1 ? (
            <p className={styles.versions}>
              {t.correctedTimes(record.version - 1)} ·{" "}
              <Link href={`/mis-mascotas/${animalId}/registros/${record.id}`}>{t.seeVersions(record.version - 1)}</Link>
            </p>
          ) : null}
        </div>
        {attached || attach ? (
          <div className={styles.documents}>
            {attached ? (
              <LinkedDocuments animalId={animalId} petName={name} documents={record.documents} canEdit={documents === "add"} />
            ) : null}
            {attach}
          </div>
        ) : null}
      </div>
    </>
  );
}
