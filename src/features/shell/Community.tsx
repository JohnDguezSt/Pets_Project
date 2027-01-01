"use client";

import { type ReactNode, useState } from "react";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";

/** «Comunidad» en el menú: aún no existe; al tocarla cuenta qué habrá ahí. */
export function CommunityButton({ className, label, children }: { className?: string; label?: string; children: ReactNode }) {
  const t = getMessages().nav.communitySoon;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      <PetSheet open={open} together title={t.title} onClose={() => setOpen(false)}>
        <p>{t.text}</p>
      </PetSheet>
    </>
  );
}
