"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode, Ref } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "@/design-system/icons";
import { Carved, CarvedBlob } from "@/design-system/patterns";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { getMessages } from "@/i18n";
import styles from "./FormShell.module.css";

/** Volver: a otra página, o al paso anterior. */
export type Back = { label: string } & ({ href: string } | { onClick: () => void });

type Phone = {
  title: string;
  back: Back;
  /** Lugar de la ilustración 3D; mientras llega, un icono. */
  art: IconName;
  /** Por pasos: barra de avance, y solo se ve el grupo del paso. */
  progress?: { step: number; of: number; label: string };
  /** Sin pasos: una línea bajo el título. */
  text?: string;
};

type FormShellProps = {
  /** El texto «Paso N de M», para llevarle el foco al cambiar de paso. */
  progressRef?: Ref<HTMLParagraphElement>;
  /** `ink`: despedida y recuerdos. */
  tone?: "panel" | "ink";
  title: string;
  text?: string;
  back: Back;
  phone: Phone;
  /** Cómo va quedando: a la izquierda en computadora, arriba en tableta. En celular no se ve. */
  panel: ReactNode;
  /** En tableta el panel reparte la foto y los datos en dos columnas. */
  panelSplit?: boolean;
  /** Botones al final del panel, solo en computadora. */
  panelActions: ReactNode;
  /** Avisos del envío, sobre los grupos. */
  message?: ReactNode;
  /** Los `FormGroup`. */
  children: ReactNode;
  foot?: ReactNode;
};

/**
 * Armazón de un formulario (maqueta aprobada el 25 dic 2026). Computadora: el
 * panel fijo a la izquierda y los grupos de color a la derecha. Tableta: el
 * panel arriba. Celular: una banda con el título y, si va por pasos, un grupo a
 * la vez. Las acciones de celular y tableta van en `ActionBar`. Lo que cambia
 * lo decide el CSS: así no parpadea al cargar.
 */
export function FormShell({ progressRef, tone = "panel", title, text, back, phone, panel, panelSplit, panelActions, message, children, foot }: FormShellProps) {
  const { progress } = phone;
  return (
    <div className={styles.shell} data-tone={tone}>
      <Carved className={styles.band}>
        <CarvedBlob shape={progress && progress.step % 2 === 0 ? 1 : 0} className={styles.art}>
          <Icon key={phone.art} name={phone.art} className="enter" />
        </CarvedBlob>
        <div className={styles.bandHead}>
          <BackButton back={phone.back} />
          <h1 className={styles.bandTitle}>{phone.title}</h1>
        </div>
        {progress ? (
          <p ref={progressRef} tabIndex={-1} className={styles.progress}>
            {Array.from({ length: progress.of }, (_, index) => (
              <span key={index} className={styles.segment} data-done={index < progress.step || undefined} aria-hidden="true" />
            ))}
            <span className="visuallyHidden">{progress.label}</span>
            <b aria-hidden="true">{getMessages().ui.stepOf(progress.step, progress.of)}</b>
          </p>
        ) : phone.text ? (
          <p className={styles.bandText}>{phone.text}</p>
        ) : null}
      </Carved>
      <StickyColumn className={styles.side}>
        <div className={styles.panel} data-split={panelSplit || undefined}>
          {panel}
          <div className={styles.panelActions}>{panelActions}</div>
        </div>
      </StickyColumn>
      <div className={styles.main}>
        <div className={styles.head}>
          <BackButton back={back} />
          <div>
            <h1 className={styles.title}>{title}</h1>
            {text ? <p className={styles.text}>{text}</p> : null}
          </div>
        </div>
        {message}
        <div className={styles.pile} data-steps={progress ? "" : undefined}>
          {children}
        </div>
        {foot ? <div className={styles.foot}>{foot}</div> : null}
      </div>
    </div>
  );
}

function BackButton({ back }: { back: Back }) {
  const icon = <Icon name="arrowLeft" />;
  return "href" in back ? (
    <Link href={back.href} className={styles.round} aria-label={back.label}>
      {icon}
    </Link>
  ) : (
    <button type="button" className={styles.round} aria-label={back.label} onClick={back.onClick}>
      {icon}
    </button>
  );
}

export type GroupTone = "tint" | "cool" | "accent" | "white";

/** Un grupo de campos, en su bloque de color; `off`: no es el paso que toca en celular. */
export function FormGroup({
  icon,
  title,
  tone,
  off = false,
  phoneOnly = false,
  children,
}: {
  icon: IconName;
  title: string;
  tone: GroupTone;
  off?: boolean;
  /** Computadora y tableta ya lo muestran en el panel. */
  phoneOnly?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`${styles.group} enter`} data-tone={tone} data-off={off || undefined} data-phone-only={phoneOnly || undefined}>
      <h2 className={styles.groupTitle}>
        <span className={styles.groupIcon} aria-hidden="true">
          <Icon name={icon} />
        </span>
        {title}
      </h2>
      <div className={styles.fields}>{children}</div>
    </section>
  );
}

/** Un campo que ocupa todo el ancho del grupo. */
export const fullField = styles.full;
/** Una nota suelta dentro de un grupo. */
export const fieldNote = styles.note;
/** El enlace discreto al final del formulario. */
export const footLink = styles.footLink;

/** Barra flotante de acciones en celular y tableta: el botón principal encaja en su recorte. */
export function ActionBar({ show = "both", start, main }: { show?: "phone" | "tablet" | "both"; start: ReactNode; main: ReactNode }) {
  return (
    <Carved as="div" role="group" aria-label={getMessages().ui.actions} className={styles.bar} data-dock="" data-show={show}>
      {start}
      <div data-cut="pill" className={styles.barMain}>
        {main}
      </div>
    </Carved>
  );
}

type FormButtonProps = {
  /** `main` y `quiet`, en la barra; `solid` y `outline`, en el panel. */
  look: "main" | "quiet" | "solid" | "outline";
  icon?: IconName;
  /** Al enviar, lo que dice mientras espera. */
  pendingLabel?: string;
  /** Espera propia, además de la del envío. */
  busy?: boolean;
} & Omit<ComponentProps<"button">, "style" | "className">;

/** Botones de la barra y del panel; con `type="submit"` muestran la espera del envío. */
export function FormButton({ look, icon, type = "button", pendingLabel, busy = false, disabled, children, ...rest }: FormButtonProps) {
  const { pending } = useFormStatus();
  const waiting = busy || (pending && type === "submit" && look !== "quiet");
  return (
    <button {...rest} type={type} className={styles.button} data-look={look} disabled={disabled || busy || pending} aria-busy={waiting || undefined}>
      {waiting ? <span className={styles.spinner} aria-hidden="true" /> : null}
      {waiting ? (pendingLabel ?? getMessages().ui.loading) : children}
      {icon && !waiting ? <Icon name={icon} /> : null}
    </button>
  );
}

/** «Cancelar»: enlace con el aspecto de los botones de la barra o del panel. */
export function FormLink({
  look,
  href,
  download = false,
  onClick,
  children,
}: {
  look: "main" | "quiet" | "solid" | "outline";
  href: string;
  onClick?: ComponentProps<typeof Link>["onClick"];
  /** Baja un archivo en lugar de cambiar de página. */
  download?: boolean;
  children: ReactNode;
}) {
  return (
    <Link href={href} {...(download ? { download: true, prefetch: false } : {})} onClick={onClick} className={styles.button} data-look={look}>
      {children}
    </Link>
  );
}
