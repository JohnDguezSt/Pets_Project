import { getMessages } from "@/i18n";
import { AdBanner } from "./AdBanner";
import { type AdSlot as Slot, bannerFor, SHOW_EMPTY_SLOTS } from "./campaigns";
import styles from "./AdBanner.module.css";

/**
 * Un lugar de publicidad: el banner de la campaña activa o, si no hay, el
 * espacio reservado (gris, con «Publicidad»), del mismo tamaño.
 */
export function AdSlot({
  slot,
  today,
  large = false,
  className,
}: {
  slot: Slot;
  /** Fecha civil AAAA-MM-DD de la persona. */
  today: string;
  large?: boolean;
  className?: string;
}) {
  const campaign = bannerFor(slot, today);
  if (campaign) return <AdBanner campaign={campaign} large={large} className={className} />;
  if (!SHOW_EMPTY_SLOTS) return null;
  const t = getMessages().ads;
  return (
    // Solo marca el lugar; no hay nada que leer ni que pulsar.
    <div
      aria-hidden="true"
      className={className ? `${styles.banner} ${styles.empty} ${className}` : `${styles.banner} ${styles.empty}`}
      data-large={large || undefined}
    >
      <span className={styles.tag}>{t.label}</span>
      <span className={styles.emptyText}>
        <span className={styles.emptyTitle}>{t.emptyTitle}</span>
        <span>{large ? t.emptyLarge : t.emptyWide}</span>
      </span>
    </div>
  );
}
