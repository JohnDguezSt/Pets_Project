"use client";

import { useState } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { PasswordForm } from "./PasswordForm";

/** Cambiar la contraseña: en celular, en una ventana; en lo demás cabe en la tarjeta. */
export function PasswordCard({ email }: { email: string | null }) {
  const t = getMessages().account.security;
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const { toast, notify } = useToast();
  return (
    <>
      <div className={styles.onPhone}>
        <p className={styles.muted}>{t.passwordText}</p>
        <Button aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {t.passwordChange}
        </Button>
      </div>
      <div className={styles.notOnPhone}>
        <PasswordForm email={email} onDone={notify} />
      </div>
      <Sheet open={open} icon="lock" title={t.passwordChange} locked={pending} onClose={() => setOpen(false)}>
        {/* Solo mientras está abierta: al volver a abrirla empieza vacía. */}
        {open ? (
          <PasswordForm
            email={email}
            onPending={setPending}
            onDone={(message) => {
              setOpen(false);
              notify(message);
            }}
          />
        ) : null}
      </Sheet>
      <ToastArea toast={toast} />
    </>
  );
}
