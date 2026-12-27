import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { mapHref, telHref } from "./vet-view";
import styles from "./VetCalls.module.css";

/** «Llamar» y «Cómo llegar», según los datos que tenga. */
export function VetCalls({ vet }: { vet: Veterinarian }) {
  const t = getMessages().vets;
  if (!vet.phone && !vet.address) return null;
  return (
    <div className={styles.actions}>
      {vet.phone ? (
        <a href={telHref(vet.phone)} className={styles.action} data-main aria-label={t.callTo(vet.name)}>
          <Icon name="phone" />
          {t.call}
        </a>
      ) : null}
      {vet.address ? (
        <a href={mapHref(vet)} target="_blank" rel="noreferrer" className={styles.action} aria-label={t.directionsTo(vet.name)}>
          <Icon name="mapPin" />
          {t.directions}
        </a>
      ) : null}
    </div>
  );
}

/** El mismo aspecto, para otra acción de la tarjeta. */
export const vetAction = styles.action;
