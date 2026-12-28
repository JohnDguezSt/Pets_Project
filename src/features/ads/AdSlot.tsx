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
  quiet = false,
  narrow = false,
  className,
}: {
  slot: Slot;
  /** Fecha civil AAAA-MM-DD de la persona. */
  today: string;
  /** Franja baja (al final del perfil). */
  slim?: boolean;
  /** Un renglón neutro, sin color ni imagen: el acento es solo de «lo que sigue» (Inicio). */
  quiet?: boolean;
  /** Como `quiet`, en una tarjeta angosta: debajo del menú en computadora. */
  narrow?: boolean;
  className?: string;
}) {
  const campaign = bannerFor(slot, today);
  if (campaign) return <AdBanner campaign={campaign} slim={slim} className={className} />;
  if (!SHOW_HOUSE_AD) return null;

  const t = getMessages().ads;
  const href = `mailto:${ADS_CONTACT_EMAIL}?subject=${encodeURIComponent(t.house.subject)}`;
  if (quiet || narrow)
    return (
      <a href={href} className={className ? `${styles.quiet} ${className}` : styles.quiet} data-narrow={narrow || undefined}>
        {narrow ? (
          <span className={`${styles.quietArt} grain`} aria-hidden="true">
            <Icon name="dog" />
            <Icon name="cat" />
          </span>
        ) : null}
        <span className={styles.quietText}>
          {t.label}
          <span className={styles.quietTitle}>{t.house.title}</span>
        </span>
        <span className={styles.quietCta}>{t.house.short}</span>
      </a>
    );
  return (
    <a
      href={href}
      className={className ? `${styles.house} ${className}` : styles.house}
      data-tone={houseTone[slot]}
      data-slim={slim || undefined}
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
