import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { AdBanner } from "./AdBanner";
import { ADS_CONTACT_EMAIL, type AdSlot as Slot, bannerFor, houseTone, SHOW_HOUSE_AD } from "./campaigns";
import styles from "./AdSlot.module.css";

/**
 * Un lugar de publicidad: el banner de la campaña activa o, si no hay, el
 * anuncio propio «Anúnciate aquí» (maqueta, sección 8), del mismo tamaño.
 */
export function AdSlot({
  slot,
  today,
  slim = false,
  block = false,
  className,
}: {
  slot: Slot;
  /** Fecha civil AAAA-MM-DD de la persona. */
  today: string;
  /** Franja baja en escritorio (al final del perfil). */
  slim?: boolean;
  /** Bloque grande y redondeado, con el alto que le toque (Inicio). */
  block?: boolean;
  className?: string;
}) {
  const campaign = bannerFor(slot, today);
  if (campaign) return <AdBanner campaign={campaign} slim={slim} className={className} />;
  if (!SHOW_HOUSE_AD) return null;

  const t = getMessages().ads;
  const href = `mailto:${ADS_CONTACT_EMAIL}?subject=${encodeURIComponent(t.house.subject)}`;
  return (
    <a
      href={href}
      className={className ? `${styles.house} ${className}` : styles.house}
      data-tone={houseTone[slot]}
      data-slim={slim || undefined}
      data-block={block || undefined}
    >
      <span className={styles.tag}>{t.label}</span>
      <span className={styles.art} aria-hidden="true">
        <span className={styles.blob} />
        <span className={`${styles.circle} ${styles.circleLg}`}>
          <Icon name="dog" />
        </span>
        <span className={`${styles.circle} ${styles.circleSm}`}>
          <Icon name="cat" />
        </span>
      </span>
      <span className={styles.text}>
        <span className={styles.kicker}>{t.house.kicker}</span>
        <span className={styles.title}>{t.house.title}</span>
        <span className={styles.cta}>
          {t.house.cta}
          <Icon name="arrowRight" />
        </span>
      </span>
    </a>
  );
}
