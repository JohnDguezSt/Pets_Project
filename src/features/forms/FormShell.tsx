"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode, Ref } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "@/design-system/icons";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { getMessages } from "@/i18n";
import { StepScene } from "./StepScene";
import styles from "./FormShell.module.css";

/** Volver: a otra página, o al paso anterior. */
export type Back = { label: string } & ({ href: string } | { onClick: () => void });

type Phone = {
  title: string;
  back: Back;
  /** Lugar de la ilustración 3D; mientras llega, un icono. */
  art: IconName;
  /** El personaje de la mascota, cuando ya se sabe. */
  character?: string | null;
  /** Por pasos: barra de avance, y solo se ve el grupo del paso. */
  progress?: { step: number; of: number; label: string };
  /** Sin pasos: una línea bajo el título. */
  text?: string;
};

type FormShellProps = {
  /** El texto «Paso N de M», para llevarle el foco al cambiar de paso. */
  progressRef?: Ref<HTMLParagraphElement>;
  /** Sobre el cielo de Inicio, con el personaje grande asomado al primer grupo. La página pone el cielo. */
  scenic?: boolean;
  /** `ink`: despedida y recuerdos. */
  tone?: "panel" | "ink";
  title: string;
  text?: string;
  back: Back;
  phone: Phone;
  /** Cómo va quedando: a la izquierda en computadora, bajo el título en tableta. En celular no se ve. */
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
 * Armazón de un formulario (estructura del 25 dic 2026, dirección limpia del
 * 28). Computadora: el panel fijo a la izquierda y los grupos a la derecha.
 * Tableta: el título, el panel y los grupos. Celular: el título con su paisaje y, si va por
 * pasos, un grupo a la vez. Las acciones de celular y tableta van en `ActionBar`. Lo que cambia
 * lo decide el CSS: así no parpadea al cargar.
 */
export function FormShell({ progressRef, scenic = false, tone = "panel", title, text, back, phone, panel, panelSplit, panelActions, message, children, foot }: FormShellProps) {
  const { progress } = phone;
  return (
    <div className={styles.shell} data-tone={tone} data-scenic={scenic || undefined} data-clean="">
      <div className={styles.band}>
        <div className={styles.bandTop}>
          <BackButton back={phone.back} />
          {progress ? (
            <p ref={progressRef} tabIndex={-1} className={styles.progress}>
              {Array.from({ length: progress.of }, (_, index) => (
                <span key={index} className={styles.segment} data-done={index < progress.step || undefined} aria-hidden="true" />
              ))}
              <span className="visuallyHidden">{progress.label}</span>
              <b aria-hidden="true">{getMessages().ui.stepOf(progress.step, progress.of)}</b>
            </p>
          ) : null}
        </div>
        <div className={styles.bandHead}>
          <h1 className={styles.bandTitle}>{phone.title}</h1>
          {!progress && phone.text ? <p className={styles.bandText}>{phone.text}</p> : null}
        </div>
        <StepScene icon={phone.art} character={phone.character} big={scenic} />
      </div>
      <div className={styles.head}>
        <BackButton back={back} />
        <div className={styles.headText}>
          <h1 className={styles.title}>{title}</h1>
          {text ? <p className={styles.text}>{text}</p> : null}
        </div>
        {scenic ? <StepScene icon={phone.art} character={phone.character} big /> : null}
      </div>
      <StickyColumn className={styles.side}>
        <div className={styles.panel} data-split={panelSplit || undefined}>
          {panel}
          <div className={styles.panelActions}>{panelActions}</div>
        </div>
      </StickyColumn>
      <div className={styles.main}>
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

/** Un grupo de campos, en su contenedor; `off`: no es el paso que toca en celular. */
export function FormGroup({
  icon,
  title,
  off = false,
  phoneOnly = false,
  closed,
  id,
  children,
}: {
  icon: IconName;
  title: string;
  off?: boolean;
  /** Computadora y tableta ya lo muestran en el panel. */
  phoneOnly?: boolean;
  /** Se abre desde su tarjeta: cerrado en todos los tamaños (`all`) o solo donde no va por pasos (`wide`). */
  closed?: "all" | "wide" | false;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`${styles.group} enter`} data-closed={closed || undefined} data-off={off || undefined} data-phone-only={phoneOnly || undefined}>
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

/** Las tarjetas de lo opcional: dicen lo que ya se sabe y abren su grupo, abajo. */
export function Extras<Key extends string>({
  title,
  text,
  items,
  open,
  onOpen,
  wide = false,
}: {
  title: string;
  text?: string;
  /** `panel`: el id del grupo que abre; `value`: lo que ya se sabe. */
  items: readonly { key: Key; icon: IconName; label: string; value: string | null; panel: string }[];
  open: Key | null;
  onOpen: (key: Key | null) => void;
  /** En celular va por pasos: ahí no salen. */
  wide?: boolean;
}) {
  return (
    <div className={`${styles.extras} enter`} data-wide={wide || undefined}>
      <h2 className={styles.extrasTitle}>{title}</h2>
      {text ? <p className={styles.extrasText}>{text}</p> : null}
      <div className={styles.extrasRow}>
        {items.map(({ key, icon, label, value, panel }) => (
          <button
            key={key}
            type="button"
            className={styles.extra}
            aria-expanded={open === key}
            aria-controls={panel}
            onClick={() => onOpen(open === key ? null : key)}
          >
            <span className={styles.extraIcon} aria-hidden="true">
              <Icon name={icon} />
            </span>
            <b>{label}</b>
            <span>{value ?? getMessages().animalForm.page.add}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Un campo que ocupa todo el ancho del grupo. */
export const fullField = styles.full;
/** Una nota suelta dentro de un grupo. */
export const fieldNote = styles.note;
/** El enlace discreto al final del formulario. */
export const footLink = styles.footLink;

/** Barra flotante de acciones en celular y tableta: oscura como el menú, con el botón principal en blanco. */
export function ActionBar({ show = "both", start, main }: { show?: "phone" | "tablet" | "both"; start: ReactNode; main: ReactNode }) {
  return (
    <div role="group" aria-label={getMessages().ui.actions} className={styles.bar} data-dock="" data-show={show}>
      {start}
      <div className={styles.barMain}>{main}</div>
    </div>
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
