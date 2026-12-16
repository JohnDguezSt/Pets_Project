import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./Brand.module.css";

/**
 * Logotipo [PROVISIONAL]: huella ámbar + «TuPet». Nombre y logotipo
 * definitivos siguen pendientes del brief de marca. Solo sobre tinta.
 */
export function Brand({
  href,
  layout = "stacked",
  className,
}: {
  href?: "/";
  layout?: "stacked" | "inline";
  className?: string;
}) {
  const name = getMessages().app.brand;
  const content = (
    <>
      <Icon name="pawPrint" className={styles.mark} />
      <span className={styles.name}>{name}</span>
    </>
  );
  const cls = className ? `${styles.brand} ${className}` : styles.brand;
  return href ? (
    <Link href={href} className={cls} data-layout={layout}>
      {content}
    </Link>
  ) : (
    <p className={cls} data-layout={layout}>
      {content}
    </p>
  );
}
