import type { ReactNode } from "react";
import type { ArtKind } from "@/features/health/CareArt";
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
  art,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Botón para volver, en celular. */
  back: { href: "/" | "/entrar"; label: string };
  /** Pie del formulario: «¿No tienes cuenta? Crea una». */
  footer?: ReactNode;
  /** El objeto que acompaña al personaje. */
  art?: ArtKind;
  children: ReactNode;
}) {
  return (
    <OutsidePage kind="entry" title={title} text={intro} back={back} art={art}>
      {children}
      {footer ? <p className={outsideNote}>{footer}</p> : null}
    </OutsidePage>
  );
}
