import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { Icon } from "@/design-system/icons";
import styles from "./Landscape.module.css";

/**
 * Una pantalla sobre su paisaje (maqueta aprobada el 1 ene 2027): el cielo llega
 * de orilla a orilla (HomeSky, en `backdrop`), la escena se apoya en la orilla
 * redonda de una hoja clara y lo demás va en la hoja. `beside` acompaña a la
 * escena: en computadora, sobre el cielo y a su derecha; en celular y tableta
 * empieza la hoja.
 */
export function Landscape({
  back,
  title,
  titleRef,
  action,
  scene,
  beside,
  kind,
  sky,
  calm = false,
  editing = false,
  children,
}: {
  back: { href: string; label: string } | { onClick: () => void; label: string };
  title?: ReactNode;
  /** Para llevar ahí el foco. */
  titleRef?: Ref<HTMLHeadingElement>;
  /** A la derecha del título. */
  action?: ReactNode;
  scene: ReactNode;
  beside?: ReactNode;
  /** `pet`: el altar o la foto de quien ya no está; `health`: su personaje, a un lado del texto. */
  kind: "pet" | "health";
  /** El paisaje no sigue la hora: su texto tampoco. */
  sky?: "night" | "morning";
  calm?: boolean;
  /** `beside` es un panel para elegir, y la hoja queda vacía. */
  editing?: boolean;
  children?: ReactNode;
}) {
  const arrow = <Icon name="arrowLeft" />;
  return (
    <div className={`${styles.page} ${calm ? "enterCalm" : "enter"}`} data-kind={kind} data-sky={sky} data-editing={editing || undefined} data-spills={kind === "pet" ? "" : undefined}>
      <div className={styles.top}>
        {"href" in back ? (
          <Link href={back.href} className={styles.back} aria-label={back.label}>
            {arrow}
          </Link>
        ) : (
          <button type="button" className={styles.back} aria-label={back.label} data-leaves="" onClick={back.onClick}>
            {arrow}
          </button>
        )}
        {title ? (
          <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className={styles.title}>
            {title}
          </h1>
        ) : null}
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
      <div className={styles.scene}>{scene}</div>
      {beside ? <div className={styles.beside}>{beside}</div> : null}
      <div className={styles.sheet}>{children}</div>
    </div>
  );
}

/** Dos columnas en computadora; `wide`, con la primera más ancha. */
export function LandscapeColumns({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div className={styles.columns} data-wide={wide || undefined}>
      {children}
    </div>
  );
}

/** Lo que va junto en una columna; en celular y tableta todo sigue en una sola. */
export function LandscapeColumn({ children }: { children: ReactNode }) {
  return <div className={styles.column}>{children}</div>;
}
