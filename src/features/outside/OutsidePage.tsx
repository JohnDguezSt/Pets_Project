import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Carved, CarvedBlob, ScreenMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./OutsidePage.module.css";

type Kind = "welcome" | "notice" | "entry";

/**
 * Pantallas sin menú (maqueta aprobada el 26 dic 2026): un panel de color con
 * su ilustración y, según `kind`, tarjetas debajo (`welcome`), solo el panel
 * (`notice`) o el formulario a un lado (`entry`).
 */
export function OutsidePage({ kind, children }: { kind: Kind; children: ReactNode }) {
  return (
    <ScreenMotion>
      <main className={styles.page} data-kind={kind}>
        {children}
      </main>
    </ScreenMotion>
  );
}

/** El panel de color: logotipo, título enorme, texto y acciones. */
export function Hero({
  art,
  title,
  titleRef,
  text,
  back,
  children,
}: {
  /** Lugar de la ilustración 3D; mientras llega, iconos. */
  art: readonly IconName[];
  title: string;
  /** Para llevarle el foco cuando el panel reemplaza a un formulario. */
  titleRef?: Ref<HTMLHeadingElement>;
  text?: ReactNode;
  /** En celular, un botón para volver ocupa el lugar del logotipo. */
  back?: { href: "/" | "/entrar"; label: string };
  children?: ReactNode;
}) {
  return (
    <Carved className={styles.hero}>
      <CarvedBlob shape={1} className={styles.art}>
        <span className={styles.icons}>
          {art.map((name) => (
            <Icon key={name} name={name} />
          ))}
        </span>
      </CarvedBlob>
      {back ? (
        <Link href={back.href} className={styles.back} aria-label={back.label}>
          <Icon name="arrowLeft" />
        </Link>
      ) : null}
      <Link href="/" className={styles.brand} data-with-back={back ? "" : undefined}>
        <span className={styles.logo} aria-hidden="true">
          <Icon name="pawPrintFill" />
        </span>
        {getMessages().app.brand}
      </Link>
      <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className={styles.title}>
        {title}
      </h1>
      {text ? <p className={styles.text}>{text}</p> : null}
      {children}
    </Carved>
  );
}

/** Botones del panel (`FormLink` y `FormButton`): a todo lo ancho en celular. */
export const heroActions = styles.actions;
/** Línea con un enlace debajo de los botones o del formulario. */
export const outsideNote = styles.note;
