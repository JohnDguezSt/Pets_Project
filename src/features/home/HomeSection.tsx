import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import styles from "./Home.module.css";

/** Una parte de Inicio: su título, un enlace si lleva a más, y su contenido suelto sobre el fondo. */
export function HomeSection({
  title,
  link,
  className,
  children,
}: {
  title: string;
  link?: { href: ComponentProps<typeof Link>["href"]; label: string };
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={className}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {link ? (
          <Link href={link.href} className={styles.sectionLink}>
            {link.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
