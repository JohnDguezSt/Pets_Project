"use client";

import Link from "next/link";
import { createContext, type ReactNode, use, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./Sheet.module.css";

type Heading = {
  title: ReactNode;
  /** Línea chica sobre el título: «Registrar para». */
  kicker?: string;
  icon?: IconName;
  /** En lugar del icono: la foto de la mascota o un botón. */
  lead?: ReactNode;
  tone?: "panel" | "adopted";
};

type SheetProps = Heading & {
  open: boolean;
  onClose: () => void;
  /** Mientras algo se guarda no se puede cerrar. */
  locked?: boolean;
  /** Ventana ancha en tableta y computadora. */
  wide?: boolean;
  /** Una ilustración con el título encima; en la ventana ancha va a un lado, de arriba a abajo. */
  scene?: ReactNode;
  /** En celular la ilustración se encoge, para dejar lugar a lo demás. */
  sceneSmall?: boolean;
  children: ReactNode;
};

/** Dónde va el pie de la ventana: fuera de lo que se desplaza. */
const FootContext = createContext<HTMLElement | null>(null);

/**
 * Encabezado y contenido, iguales en la ventana y en la página que la sustituye.
 * El título va suelto, sin bloque de color: dentro de una ventana el color de
 * acción es solo de lo que se toca (pedido del responsable, 27 dic 2026).
 */
function Frame({
  title,
  kicker,
  icon,
  lead,
  tone,
  titleId,
  as: Title = "h2",
  close,
  children,
}: Heading & { titleId: string; as?: "h1" | "h2"; close: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className={styles.head} data-tone={tone}>
        {lead ??
          (icon ? (
            <span className={styles.icon} aria-hidden="true">
              <Icon name={icon} />
            </span>
          ) : null)}
        <Title id={titleId} className={styles.title}>
          {kicker ? <span className={styles.kicker}>{kicker} </span> : null}
          {title}
        </Title>
        {close}
      </div>
      {children}
    </>
  );
}

/**
 * Ventana de la app (maqueta aprobada el 25 dic 2026): sube desde abajo en
 * celular y va al centro en tableta y computadora. Es un `<dialog>` modal: el
 * navegador atrapa el foco y Esc la cierra.
 */
export function Sheet({ open, onClose, locked = false, wide = false, scene, sceneSmall = false, children, ...heading }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [foot, setFoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Next conserva las pantallas que se ocultan: no debe quedar abierta en una de ellas.
  useEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      data-wide={wide || undefined}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (locked && event.target === event.currentTarget) event.preventDefault();
      }}
      // React también avisa aquí cuando se cierra una ventana abierta desde esta.
      onClose={(event) => {
        // Si ya se volvió a abrir, este aviso llegó tarde.
        if (event.target === event.currentTarget && !event.currentTarget.open) onClose();
      }}
      // Tocar fuera de la hoja (el fondo) la cierra. Un enlace también, antes de salir: si no,
      // al volver a esta pantalla (que Next conserva) podría reabrirse.
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a")) onClose();
        if (event.target === event.currentTarget && !locked) ref.current?.close();
      }}
    >
      <div className={styles.content} data-scene={scene ? (sceneSmall ? "small" : "full") : undefined}>
        {scene ? <div className={styles.scene}>{scene}</div> : null}
        <Frame
          {...heading}
          titleId={titleId}
          close={
            <button
              type="button"
              className={styles.close}
              aria-label={getMessages().health.close}
              disabled={locked}
              onClick={() => ref.current?.close()}
            >
              <Icon name="x" />
            </button>
          }
        >
          <div className={styles.body}>
            <FootContext value={foot}>{children}</FootContext>
          </div>
          <div ref={setFoot} className={styles.footPlace} />
        </Frame>
      </div>
    </dialog>
  );
}

/** Lo mismo que la ventana, como página: a donde llegan los enlaces directos. */
export function WindowPage({ back, children, ...heading }: Heading & { back: { href: string; label: string }; children: ReactNode }) {
  return (
    <div className={`${styles.page} enter`}>
      <Frame
        {...heading}
        titleId={useId()}
        as="h1"
        close={
          <Link href={back.href} className={styles.close} aria-label={back.label}>
            <Icon name="x" />
          </Link>
        }
      >
        <div className={styles.body}>{children}</div>
      </Frame>
    </div>
  );
}

/** «Atrás» en el encabezado, cuando la ventana tiene más de una pantalla. */
export function SheetBack({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={styles.back} aria-label={label} onClick={onClick}>
      <Icon name="arrowLeft" />
    </button>
  );
}

/**
 * Botones al pie, siempre a la vista. Lo que cancela o anula va primero. Se
 * dibujan fuera del formulario que los contiene: el de enviar lleva su `form`.
 */
export function SheetFoot({ apart = false, hidden = false, children }: { apart?: boolean; hidden?: boolean; children: ReactNode }) {
  const place = use(FootContext);
  const foot = (
    <div data-dock className={styles.foot} data-apart={apart || undefined} hidden={hidden}>
      {children}
    </div>
  );
  return place ? createPortal(foot, place) : foot;
}

/** Dos bloques lado a lado cuando caben. */
export const sheetColumns = styles.columns;
/** Foto o inicial de la mascota en el encabezado. */
export const sheetFace = styles.face;
