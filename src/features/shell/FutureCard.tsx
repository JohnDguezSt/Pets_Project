import { Icon, type IconName } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./FutureCard.module.css";

/**
 * Tarjeta de algo que todavía no existe (opción B del responsable): se ve
 * marcada «Futuro», sin datos inventados y sin acción.
 */
export function FutureCard({
  icon,
  title,
  text,
  className,
}: {
  icon: IconName;
  title: string;
  text: string;
  className?: string;
}) {
  return (
    <section className={className ? `${styles.card} ${className}` : styles.card} aria-label={title}>
      <div className={styles.head}>
        <Icon name={icon} className={styles.icon} />
        <h2 className={styles.title}>{title}</h2>
        <span className={styles.tag}>{getMessages().home.future}</span>
      </div>
      <p className={styles.text}>{text}</p>
    </section>
  );
}
