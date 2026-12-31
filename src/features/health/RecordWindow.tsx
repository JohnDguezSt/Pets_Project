"use client";

import Link from "next/link";
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { DocumentKind } from "@/domain/documents/documents";
import { ToastArea, useToast } from "@/design-system/patterns";
import { DocumentForm } from "@/features/documents/DocumentForm";
import { SheetBack } from "@/features/documents/Sheet";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { correctHealthHere, voidHealthHere } from "./actions";
import { isHealthKind } from "./form-state";
import { HealthForm } from "./HealthForm";
import { hasCareArt } from "./CareArt";
import { RecordDetail } from "./RecordDetail";
import type { RecordView } from "./record-view";
import styles from "./RecordWindow.module.css";
import type { VaccineAid } from "./vaccine-aid";

/** Lo que muestra la ventana. Al corregir recuerda la versión: cuando llega otra, ya se guardó. */
type Mode = { name: "view"; notice?: string } | { name: "correct"; version: number } | { name: "attach" };

const VIEW: Mode = { name: "view" };

/**
 * Ver, corregir y anular una vacuna, un peso o una nota sin salir de la
 * pantalla. Los enlaces a los registros siguen siendo enlaces (sirven en otra
 * pestaña del navegador); al tocarlos aquí, abren la ventana.
 */
export function RecordWindow({
  animalId,
  name,
  records,
  today,
  aid,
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
  aid?: VaccineAid;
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

  const { toast, notify } = useToast();
  const notice = mode.name === "view" ? mode.notice : undefined;
  useEffect(() => {
    if (notice) notify(notice);
  }, [notice, notify]);

  // Al cambiar de contenido, el botón que tenía el foco ya no está.
  const panel = useRef<HTMLDivElement>(null);
  const shown = `${mode.name}${record?.voided ? "voided" : ""}`;
  const before = useRef({ id, shown });
  useEffect(() => {
    if (before.current.id === id && before.current.shown !== shown) panel.current?.focus({ preventScroll: true });
    before.current = { id, shown };
  }, [id, shown]);

  // Antes de que el enlace cambie de pantalla. Con Ctrl, Mayús o el botón central, abre su página como siempre.
  const onClickCapture = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = event.target instanceof Element ? event.target.closest("a")?.getAttribute("href") : null;
    const found = records.find((item) => href === `/mis-mascotas/${animalId}/registros/${item.id}`);
    if (!found) return;
    event.preventDefault();
    setId(found.id);
    setMode(VIEW);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    // Sin esto, el aviso volvería a salir al regresar a esta pantalla, que Next conserva.
    if (mode.name === "view") setMode(VIEW);
  };

  /** Corregir y adjuntar se abren en la misma ventana: de ahí se regresa a su detalle. */
  const back = <SheetBack leaves label={t.detail.backToRecord} onClick={() => setMode(VIEW)} />;
  const heading = (item: RecordView) => {
    const kind = t.detail.kinds[item.kind];
    if (mode.name === "correct") return { kicker: t.detail.correct, title: item.kind === "note" ? kind : item.title, lead: back };
    if (mode.name === "attach") return { kicker: item.title, title: getMessages().documents.attachTitle, lead: back };
    return { kicker: kind, title: item.title };
  };

  return (
    <>
      <div className={styles.around} onClickCapture={onClickCapture}>
        {children}
      </div>
      <PetSheet open={open} wide petId={animalId} art={mode.name === "attach" ? "document" : record?.kind === "note" ? "diary" : record && hasCareArt(record.kind) ? record.kind : undefined} {...(record ? heading(record) : { title: "" })} onClose={close}>
        {record ? (
          <div ref={panel} key={`${record.id}${mode.name}`} tabIndex={-1} className={`${styles.panel} enter`}>
            {mode.name === "correct" && isHealthKind(record.kind) ? (
              <HealthForm
                kind={record.kind}
                action={correctHealthHere.bind(null, record.id, record.kind)}
                today={today}
                aid={aid}
                recordId={record.id}
                initialValues={record.values}
                submitLabel={t.saveCorrection}
              >
                <p className={styles.kept}>{t.correctionKept}</p>
              </HealthForm>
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
                onSaved={() => setMode({ name: "view", notice: getMessages().documents.saved })}
                stays
              />
            ) : (
              <RecordDetail
                animalId={animalId}
                petName={name}
                record={record}
                documents={documents}
                onAttach={() => setMode({ name: "attach" })}
                onVoid={canEdit ? voidHealthHere.bind(null, record.id) : undefined}
                correct={() => setMode({ name: "correct", version: record.version })}
                versions={
                  record.version > 1 ? (
                    <Link href={`/mis-mascotas/${animalId}/registros/${record.id}`} className={styles.versions}>
                      {t.detail.seeVersions(record.version - 1)}
                    </Link>
                  ) : null
                }
              />
            )}
          </div>
        ) : null}
        {/* Dentro de la ventana: lo de fuera queda debajo de ella. */}
        <ToastArea toast={toast} />
      </PetSheet>
    </>
  );
}
