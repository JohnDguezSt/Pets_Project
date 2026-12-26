import type { ReactNode } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Hero, OutsidePage, outsideNote } from "@/features/outside/OutsidePage";
import styles from "./AuthPage.module.css";

/**
 * Pantallas de cuenta sin sesión: el panel de color y, a un lado en
 * computadora o debajo en celular y tableta, el formulario en su bloque.
 */
export function AuthPage({
  title,
  intro,
  art,
  back,
  form,
  footer,
  children,
}: {
  title: string;
  intro?: ReactNode;
  art: readonly IconName[];
  /** Botón para volver, en celular. */
  back: { href: "/" | "/entrar"; label: string };
  /** Título del bloque del formulario. */
  form: { icon: IconName; title: string };
  /** Pie del formulario: «¿No tienes cuenta? Crea una». */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <OutsidePage kind="entry">
      <Hero art={art} title={title} text={intro} back={back} />
      <section className={styles.form}>
        <h2 className={styles.heading}>
          <span className={styles.icon} aria-hidden="true">
            <Icon name={form.icon} />
          </span>
          {form.title}
        </h2>
        {children}
        {footer ? <p className={`${outsideNote} ${styles.footer}`}>{footer}</p> : null}
      </section>
    </OutsidePage>
  );
}
