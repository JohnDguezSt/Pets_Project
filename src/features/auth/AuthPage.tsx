import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Blob } from "@/design-system/patterns";
import { Brand } from "@/features/shell/Brand";
import styles from "./AuthPage.module.css";

type AuthPageProps = {
  title: string;
  intro?: ReactNode;
  /** Logotipo arriba y título centrado (pantalla «Entrar»). */
  centered?: boolean;
  /** Botón redondo para volver (p. ej. a la bienvenida). */
  back?: { href: "/" | "/entrar"; label: string };
  /** Pie de la pantalla: «¿No tienes cuenta? Crea una». */
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * Pantallas de cuenta sobre tinta, con manchas teal y ámbar
 * (estilo «Paw Light» aprobado). Los formularios van debajo del título.
 */
export function AuthPage({ title, intro, centered = false, back, footer, children }: AuthPageProps) {
  return (
    <main className={`${styles.page} toneInk`}>
      <Blob tone="teal" shape={2} className={styles.blobTop} />
      <Blob tone="amber" shape={1} className={styles.blobBottom} />
      <div className={styles.inner}>
        {back ? (
          <Link href={back.href} className={styles.back} aria-label={back.label}>
            <Icon name="arrowLeft" />
          </Link>
        ) : null}
        {centered ? <Brand href="/" className={styles.brand} /> : null}
        <header className={styles.header} data-centered={centered || undefined}>
          <h1 className={styles.title}>{title}</h1>
          {intro ? <p className={styles.intro}>{intro}</p> : null}
        </header>
        <div className={styles.body}>{children}</div>
        {footer ? <p className={styles.footer}>{footer}</p> : null}
      </div>
    </main>
  );
}
