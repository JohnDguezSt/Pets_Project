"use client";

import { useId, useState } from "react";
import { Icon } from "@/design-system/icons";
import { formatMicrochip } from "@/domain/animals/microchip";
import { CopyButton } from "@/features/animals/CopyButton";
import { useWide } from "@/features/shell/useWide";
import { getMessages } from "@/i18n";
import styles from "./PetPanel.module.css";

/** Señas y microchip: en celular y tableta se despliegan; en escritorio están siempre a la vista. */
export function MarksAndChip({ marks, microchip }: { marks: string | null; microchip: string | null }) {
  const t = getMessages().animalProfile;
  const id = useId();
  const wide = useWide();
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.marks}>
      {wide ? (
        <h3 className={styles.marksTitle}>{t.marksAndChip}</h3>
      ) : (
        <button type="button" className={styles.marksTitle} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {t.marksAndChip}
          <Icon name="chevronRight" />
        </button>
      )}
      <div id={id} className={styles.fold} data-open={open || undefined}>
        <dl>
          {marks ? (
            <div>
              <dt>{t.marks}</dt>
              <dd className={styles.marksText}>{marks}</dd>
            </div>
          ) : null}
          {microchip ? (
            <div>
              <dt>{t.microchip}</dt>
              <dd className={styles.chip}>
                {formatMicrochip(microchip)}
                <CopyButton text={microchip} />
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  );
}
