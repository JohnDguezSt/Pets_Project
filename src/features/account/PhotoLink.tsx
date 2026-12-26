"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { isWide, useFormPhoto } from "@/features/animals/useFormPhoto";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { uploadMyPhoto } from "./actions";

/** «Agregar / Cambiar foto»: en escritorio se elige y encuadra en una ventana; en el teléfono, en su pantalla. */
export function PhotoLink({ hasPhoto }: { hasPhoto: boolean }) {
  const t = getMessages().account.profile;
  const [state, upload, saving] = useActionState(uploadMyPhoto, { status: "idle" });
  const { start, opening, failed, element } = useFormPhoto({
    photo: null,
    previews: ["round"],
    onPhoto: (photo) => {
      const formData = new FormData();
      formData.set("photo", photo.blob, "foto.jpg");
      formData.set("crop", photo.crop);
      URL.revokeObjectURL(photo.url);
      startTransition(() => upload(formData));
    },
  });
  const busy = opening || saving;
  const problem = failed ? getMessages().animalForm.page.photoUnreadable : state.status === "error" ? state.message : null;
  return (
    <>
      <Link
        href="/cuenta/foto"
        className={styles.link}
        aria-busy={busy || undefined}
        onClick={(event) => {
          // Con Ctrl, Mayús u otro botón, el enlace se abre como siempre.
          if (!isWide() || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (!busy) start();
        }}
      >
        <Icon name="camera" />
        {saving ? getMessages().agenda.working : hasPhoto ? t.photoChange : t.photoAdd}
      </Link>
      {element}
      {problem && !busy ? <Alert tone="danger" announce="polite" title={problem} /> : null}
    </>
  );
}
