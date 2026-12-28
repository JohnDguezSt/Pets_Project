import { getMessages } from "@/i18n";
import type { PetNotices } from "./pet-notices";
import styles from "./PetNotice.module.css";

/** «Hoy» o «Atrasado», solo si la mascota tiene un cuidado que no puede esperar. */
export function PetNotice({ notice, className }: { notice: PetNotices[string]; className?: string }) {
  if (!notice) return null;
  const t = getMessages().myPets;
  return (
    <span className={className ? `${styles.notice} ${className}` : styles.notice} data-late={notice === "late" || undefined}>
      <span className="visuallyHidden">{t.noticeLabel} </span>
      {t.notices[notice]}
    </span>
  );
}
