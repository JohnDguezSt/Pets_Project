"use client";

import Link from "next/link";
import { type KeyboardEvent, useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Block } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import menu from "@/features/health/RegisterMenu.module.css";
import { getMessages } from "@/i18n";
import { deleteDocument } from "./actions";
import { canSend, documentFiles, download } from "./document-files";
import styles from "./DocumentViewer.module.css";
import { Sheet, SheetFoot } from "./Sheet";
import type { DocumentView } from "./views";

const noStore = () => () => {};

/** Un documento a pantalla completa (maqueta del hito 4): sus hojas, sus miniaturas y «Opciones». */
export function DocumentViewer({
  animalId,
  petName,
  document: opened,
  startAt = 0,
  canEdit = true,
  onClose,
}: {
  animalId: string;
  petName: string;
  /** Documento abierto, o null si está cerrado. */
  document: DocumentView | null;
  /** Hoja con la que se abre. */
  startAt?: number;
  /** Puede cambiar sus datos o eliminarlo; enviarlo y descargarlo, siempre. */
  canEdit?: boolean;
  onClose: () => void;
}) {
  const t = getMessages().documents.viewer;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const [panel, setPanel] = useState<"options" | "delete" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<"send" | "download" | null>(null);
  const [deleting, startDeleting] = useTransition();
  const sendable = useSyncExternalStore(noStore, canSend, () => false);
  /** Archivos ya preparados: «Enviar» necesita tenerlos listos al tocar. */
  const files = useRef<{ id: string; ready: Promise<File[]> } | null>(null);

  // El documento se conserva mientras la ventana se desvanece al cerrar.
  const [last, setLast] = useState<DocumentView | null>(null);
  if (opened && opened !== last) {
    setLast(opened);
    if (opened.id !== last?.id) setPosition(startAt);
  }
  const item = opened ?? last;
  const open = opened !== null;
  const openId = opened?.id;

  // Next conserva las pantallas que se ocultan: al irse a «Editar datos» también debe cerrarse,
  // porque una ventana modal abierta, aunque no se vea, bloquea la pantalla siguiente.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, [open]);
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (openId && track) track.scrollTo({ left: startAt * track.clientWidth, behavior: "instant" });
  }, [openId, startAt]);

  if (!item) return null;
  const { sheets } = item;
  const many = sheets.length > 1;

  const goTo = (index: number) => {
    const track = trackRef.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = Math.min(Math.max(index, 0), sheets.length - 1);
    track?.scrollTo({ left: target * track.clientWidth, behavior: calm ? "instant" : "smooth" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    goTo(position + (event.key === "ArrowLeft" ? -1 : 1));
  };

  const prepare = () => {
    if (files.current?.id !== item.id) {
      const ready = documentFiles(item, petName);
      // El error se muestra al tocar «Enviar» o «Descargar», y ahí se vuelve a intentar.
      ready.catch(() => {
        files.current = null;
      });
      files.current = { id: item.id, ready };
    }
    return files.current.ready;
  };
  const use = async (action: "send" | "download") => {
    setMessage(null);
    setBusy(action);
    try {
      const ready = await prepare();
      if (action === "download") download(ready);
      else await navigator.share({ files: ready, title: item.title });
      setPanel(null);
    } catch (error) {
      const reason = error instanceof DOMException ? error.name : "";
      // Cerró el menú de enviar: no es un error.
      if (reason !== "AbortError") setMessage(reason === "NotAllowedError" ? t.tapAgain : t.fileFailed);
    } finally {
      setBusy(null);
    }
  };
  const confirmDelete = () => {
    setMessage(null);
    startDeleting(async () => {
      if (await deleteDocument(animalId, item.id).catch(() => false)) {
        setPanel(null);
        onClose();
      } else setMessage(t.deleteFailed);
    });
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        className={`${styles.viewer} toneInk`}
        aria-label={item.title}
        onKeyDown={onKeyDown}
        onClose={() => {
          setPanel(null);
          setMessage(null);
          files.current = null;
          onClose();
        }}
      >
        <div className={styles.layout}>
          <div className={styles.head}>
            <button type="button" className={styles.round} aria-label={t.close} onClick={() => dialogRef.current?.close()}>
              <Icon name="x" />
            </button>
            <div className={styles.titles}>
              <h2 className={styles.title}>{item.title}</h2>
              <p className={styles.detail}>{item.detail || item.contents}</p>
            </div>
            <button
              type="button"
              className={styles.round}
              aria-label={t.options}
              aria-haspopup="dialog"
              onClick={() => {
                setMessage(null);
                setPanel("options");
                void prepare().catch(() => undefined);
              }}
            >
              <Icon name="ellipsis" />
            </button>
          </div>

          <div
            ref={trackRef}
            className={styles.track}
            role="group"
            aria-label={t.pages}
            tabIndex={0}
            onScroll={(event) => {
              const { scrollLeft, clientWidth } = event.currentTarget;
              if (open && clientWidth > 0) setPosition(Math.round(scrollLeft / clientWidth));
            }}
          >
            {sheets.map((sheet, index) => (
              <div key={sheet.id} className={styles.slide} aria-hidden={index !== position || undefined}>
                {sheet.isPdf ? (
                  <div className={styles.pdfPage}>
                    <span className={styles.pdf}>
                      <Icon name="fileText" />
                      {getMessages().documents.pdf}
                    </span>
                    <p>{getMessages().documents.pdfOf(sheet.size)}</p>
                    <a
                      href={sheet.src}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.openPdf}
                      tabIndex={index === position ? undefined : -1}
                    >
                      {t.openPdf}
                      <Icon name="arrowUpRight" />
                    </a>
                  </div>
                ) : Math.abs(index - position) <= 1 ? (
                  // Hoja privada: no pasa por la optimización de Next.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={sheet.src} alt={t.sheetOf(index + 1, sheets.length)} className={styles.page} />
                ) : null}
              </div>
            ))}
          </div>

          {many ? (
            <>
              <p className="visuallyHidden" aria-live="polite">
                {t.sheetOf(position + 1, sheets.length)}
              </p>
              <button
                type="button"
                className={styles.round}
                data-place="previous"
                aria-label={t.previous}
                disabled={position === 0}
                onClick={() => goTo(position - 1)}
              >
                <Icon name="chevronLeft" />
              </button>
              <button
                type="button"
                className={styles.round}
                data-place="next"
                aria-label={t.next}
                disabled={position === sheets.length - 1}
                onClick={() => goTo(position + 1)}
              >
                <Icon name="chevronRight" />
              </button>
              <ul role="list" className={styles.strip}>
                {sheets.map((sheet, index) => (
                  <li key={sheet.id}>
                    <button
                      type="button"
                      className={styles.thumb}
                      aria-label={t.seeSheet(index + 1)}
                      aria-current={index === position || undefined}
                      onClick={() => goTo(index)}
                    >
                      {sheet.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={sheet.thumbnail} alt="" />
                      ) : (
                        <Icon name="fileText" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </dialog>

      <Sheet
        open={panel === "options"}
        icon="fileText"
        title={item.title}
        onClose={() => setPanel((value) => (value === "options" ? null : value))}
      >
        <ul role="list" className={`${menu.list} enterList`}>
          {sendable ? (
            <Option icon="share" label={t.send} hint={busy === "send" ? t.preparing : t.sendHint} disabled={busy !== null} onClick={() => void use("send")} />
          ) : null}
          <Option
            icon="download"
            label={t.download}
            hint={busy === "download" ? t.preparing : undefined}
            disabled={busy !== null}
            onClick={() => void use("download")}
          />
          {canEdit ? (
            <>
              <li>
                {/* Se cierra al tocar, no al ocultarse la pantalla: si no, a veces seguía abierto al volver. */}
                <Link href={`/mis-mascotas/${animalId}/documentos/${item.id}/editar`} className={menu.option} onClick={onClose}>
                  <OptionContent icon="pencil" label={t.edit} />
                </Link>
              </li>
              <Option icon="trash" label={t.delete} danger onClick={() => setPanel("delete")} />
            </>
          ) : null}
        </ul>
        {message ? (
          <p role="alert" className={styles.message}>
            {message}
          </p>
        ) : null}
      </Sheet>

      <Sheet
        open={panel === "delete"}
        icon="trash"
        title={t.deleteTitle}
        locked={deleting}
        onClose={() => setPanel((value) => (value === "delete" ? null : value))}
      >
        <Block tone="tint">
          <p>{t.deleteText(item.title, item.link?.text)}</p>
        </Block>
        {message ? (
          <p role="alert" className={styles.message}>
            {message}
          </p>
        ) : null}
        <SheetFoot>
          <Button variant="ghost" disabled={deleting} onClick={() => setPanel(null)}>
            {t.keep}
          </Button>
          <Button variant="danger" loading={deleting} loadingLabel={t.deleting} onClick={confirmDelete}>
            {t.delete}
          </Button>
        </SheetFoot>
      </Sheet>
    </>
  );
}

function OptionContent({ icon, label, hint, danger }: { icon: IconName; label: string; hint?: string; danger?: boolean }) {
  return (
    <>
      <span className={menu.dot} data-kind={danger ? "danger" : "note"}>
        <Icon name={icon} />
      </span>
      <span className={menu.text}>
        <span className={menu.label}>{label}</span>
        {hint ? <span className={menu.hint}>{hint}</span> : null}
      </span>
    </>
  );
}

function Option({
  disabled,
  onClick,
  ...content
}: { icon: IconName; label: string; hint?: string; danger?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" className={menu.option} data-tone={content.danger ? "danger" : undefined} disabled={disabled} onClick={onClick}>
        <OptionContent {...content} />
      </button>
    </li>
  );
}
