import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Blob, ScreenMotion } from "@/design-system/patterns";
import { Brand } from "@/features/shell/Brand";
import { getMessages } from "@/i18n";
import styles from "./AuthPage.module.css";

type AuthPageProps = {
  title: string;
  intro?: ReactNode;
  /** Logotipo arriba y título centrado (pantalla «Entrar», en móvil). */
  centered?: boolean;
  /** Botón redondo para volver (p. ej. a la bienvenida). */
  back?: { href: "/" | "/entrar"; label: string };
  /** Pie de la pantalla: «¿No tienes cuenta? Crea una». */
  footer?: ReactNode;
  /** Texto del panel de tinta en escritorio; por defecto, el de «Entrar». */
  panel?: { title: string; text: string };
  children: ReactNode;
};

/**
 * Pantallas de cuenta (estilo «Paw Light» aprobado).
 * Móvil y tableta: todo sobre tinta, con manchas teal y ámbar.
 * Escritorio: se parte en dos, la marca en un panel de tinta a la izquierda
 * y el formulario en una tarjeta blanca sobre marfil a la derecha.
 */
export function AuthPage({ title, intro, centered = false, back, footer, panel, children }: AuthPageProps) {
  const side = panel ?? getMessages().auth.panel;
  // Si el panel ya dice lo mismo que la introducción, en escritorio no se repite.
  const introOnPanel = typeof intro === "string" && intro === side.text;

  return (
    <ScreenMotion>
      <main className={styles.page}>
        <aside className={`${styles.panel} toneInk`}>
          <Blob tone="teal" shape={2} className={styles.panelBlobTeal} />
          <Blob tone="amber" shape={1} className={styles.panelBlobAmber} />
          <Brand href="/" className={styles.panelBrand} />
          <p className={styles.panelTitle}>{side.title}</p>
          <p className={styles.panelText}>{side.text}</p>
          <div className={styles.panelArt} aria-hidden="true">
            <span className={`${styles.artCircle} ${styles.artLg}`}>
              <Icon name="dog" />
            </span>
            <span className={`${styles.artCircle} ${styles.artSm}`}>
              <Icon name="cat" />
            </span>
          </div>
        </aside>

        <div className={`${styles.formSide} toneInkCompact`}>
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
              {intro ? (
                <p className={styles.intro} data-on-panel={introOnPanel || undefined}>
                  {intro}
                </p>
              ) : null}
            </header>
            <div className={styles.body}>{children}</div>
            {footer ? <p className={styles.footer}>{footer}</p> : null}
          </div>
        </div>
      </main>
    </ScreenMotion>
  );
}
