"use client";

import { startTransition, useState } from "react";
import { Icon } from "@/design-system/icons";
import { NoticeMotion } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./AddedNotice.module.css";

/** «¡Listo!» tras registrar en una página (escritorio): un aviso sobre su perfil que se puede cerrar. */
export function AddedNotice({
  name,
  photoFailed,
  vaccineHref,
}: {
  name: string;
  /** Se registró, pero su foto no se pudo guardar. */
  photoFailed: boolean;
  vaccineHref?: string;
}) {
  const t = getMessages().animalDone;
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const close = () => {
    startTransition(() => setOpen(false));
    // Al recargar no vuelve a salir.
    window.history.replaceState(null, "", window.location.pathname);
  };
  return (
    <NoticeMotion>
      <div className={`${styles.notice} toneInk`} role="status">
        <span className={styles.dot} aria-hidden="true">
          <Icon name="check" />
        </span>
        <div className={styles.text}>
          <p className={styles.title}>{t.noticeTitle(name)}</p>
          <p>{photoFailed ? t.noticeNoPhoto : t.noticeText}</p>
        </div>
        {vaccineHref ? (
          <ButtonLink href={vaccineHref} size="sm">
            {t.noticeVaccine}
          </ButtonLink>
        ) : null}
        <button type="button" className={styles.close} aria-label={t.noticeClose} onClick={close}>
          <Icon name="x" />
        </button>
      </div>
    </NoticeMotion>
  );
}
