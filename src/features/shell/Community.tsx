"use client";

import { type ReactNode, useState } from "react";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import styles from "./Community.module.css";

/** «Comunidad» en el menú: aún no existe; al tocarla cuenta qué habrá ahí. */
export function CommunityButton({ className, label, children }: { className?: string; label?: string; children: ReactNode }) {
  const t = getMessages().nav.communitySoon;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      <Sheet open={open} title={t.title} onClose={() => setOpen(false)}>
        <p className={styles.text}>{t.text}</p>
      </Sheet>
    </>
  );
}
