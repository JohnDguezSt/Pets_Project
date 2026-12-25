import { getMessages } from "@/i18n";
import type { AdCampaign } from "./campaigns";
import styles from "./AdBanner.module.css";

/**
 * Banner de un negocio: una imagen fija con su etiqueta «Publicidad», que se
 * abre en otra pestaña.
 */
export function AdBanner({ campaign, slim = false, className }: { campaign: AdCampaign; slim?: boolean; className?: string }) {
  const t = getMessages().ads;
  return (
    <a
      href={campaign.href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={className ? `${styles.banner} ${className}` : styles.banner}
      data-slim={slim || undefined}
    >
      <span className={styles.tag}>{t.label}</span>
      {/* Imagen del negocio, ya optimizada por la campaña: no pasa por next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={campaign.wide} alt={campaign.alt} className={styles.image} />
      <span className="visuallyHidden">{t.newTab}</span>
    </a>
  );
}
