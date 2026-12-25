import { getMessages } from "@/i18n";
import type { AdCampaign } from "./campaigns";
import styles from "./AdBanner.module.css";

/**
 * Banner de un negocio: una imagen fija con su etiqueta «Publicidad», que se
 * abre en otra pestaña. `large` usa la imagen 3:2 en escritorio (arriba de
 * Inicio) y la 12:5 en móvil.
 */
export function AdBanner({ campaign, large = false, slim = false, className }: { campaign: AdCampaign; large?: boolean; slim?: boolean; className?: string }) {
  const t = getMessages().ads;
  return (
    <a
      href={campaign.href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={className ? `${styles.banner} ${className}` : styles.banner}
      data-large={large || undefined}
      data-slim={slim || undefined}
    >
      <span className={styles.tag}>{t.label}</span>
      <picture>
        {large ? <source media="(width >= 64rem)" srcSet={campaign.large} /> : null}
        {/* Imagen del negocio, ya optimizada por la campaña: no pasa por next/image. */}
        <img src={campaign.wide} alt={campaign.alt} className={styles.image} />
      </picture>
      <span className="visuallyHidden">{t.newTab}</span>
    </a>
  );
}
