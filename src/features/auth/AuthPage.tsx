import type { ReactNode } from "react";
import { OutsidePage, outsideNote } from "@/features/outside/OutsidePage";

/**
 * Pantallas de cuenta sin sesión: el formulario en su tarjeta, con los
 * personajes asomados, bajo el cielo de Inicio.
 */
export function AuthPage({
  title,
  intro,
  back,
  footer,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Botón para volver, en celular. */
  back: { href: "/" | "/entrar"; label: string };
  /** Pie del formulario: «¿No tienes cuenta? Crea una». */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <OutsidePage kind="entry" title={title} text={intro} back={back}>
      {children}
      {footer ? <p className={outsideNote}>{footer}</p> : null}
    </OutsidePage>
  );
}
