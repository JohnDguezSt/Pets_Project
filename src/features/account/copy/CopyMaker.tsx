"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, NoticeMotion } from "@/design-system/patterns";
import { Button, Switch } from "@/design-system/primitives";
import { download } from "@/features/documents/document-files";
import { getMessages } from "@/i18n";
import styles from "../Account.module.css";
import { type Copy, makeCopy } from "./make-copy";

type State =
  | { step: "idle" }
  | { step: "working"; done: number; total: number }
  | { step: "ready"; copy: Copy }
  | { step: "failed" };

/** «Descargar una copia»: se arma en el dispositivo y luego se guarda con un toque. */
export function CopyMaker({ photos, documents }: { photos: string | null; documents: string | null }) {
  const t = getMessages().account.data;
  const [wanted, setWanted] = useState({ photos: photos !== null, documents: documents !== null });
  const [state, setState] = useState<State>({ step: "idle" });
  const running = useRef<AbortController>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const working = state.step === "working";

  // Al salir de la pantalla se deja de descargar.
  useEffect(
    () => () => {
      running.current?.abort();
      setState({ step: "idle" });
    },
    [],
  );
  // El botón que se tocó ya no está: el foco pasa al que sigue.
  useEffect(() => {
    if (state.step === "ready") saveRef.current?.focus();
  }, [state.step]);

  async function prepare() {
    const controller = new AbortController();
    running.current = controller;
    setState({ step: "working", done: 0, total: 0 });
    try {
      const copy = await makeCopy(wanted, controller.signal, (done, total) => {
        if (!controller.signal.aborted) setState({ step: "working", done, total });
      });
      setState({ step: "ready", copy });
    } catch {
      if (!controller.signal.aborted) setState({ step: "failed" });
    }
  }

  const choose = (part: keyof typeof wanted) => (checked: boolean) => {
    setWanted({ ...wanted, [part]: checked });
    // La copia que ya estaba lista no era con esto.
    setState({ step: "idle" });
  };

  return (
    <>
      <p className={styles.muted}>{photos || documents ? t.copyText : t.copyTextOnly}</p>
      {photos ? (
        <Switch label={t.photos} hint={photos} checked={wanted.photos} onCheckedChange={choose("photos")} disabled={working} />
      ) : null}
      {documents ? (
        <Switch
          label={t.documents}
          hint={documents}
          checked={wanted.documents}
          onCheckedChange={choose("documents")}
          disabled={working}
        />
      ) : null}
      {state.step === "working" ? (
        <NoticeMotion>
          <div className={styles.working}>
            <p role="status">{t.preparing}</p>
            <progress
              className={styles.progress}
              aria-label={t.preparing}
              max={state.total || 1}
              value={state.total === 0 ? undefined : state.done}
            />
          </div>
        </NoticeMotion>
      ) : null}
      {state.step === "failed" ? <Alert tone="danger" title={t.failed} announce="polite" /> : null}
      {state.step === "ready" ? (
        state.copy.missing > 0 ? (
          <Alert tone="warning" title={t.missing(state.copy.missing)} announce="polite" />
        ) : (
          <NoticeMotion>
            <div className={styles.note} role="status">
              <Icon name="check" />
              <p>{t.ready}</p>
            </div>
          </NoticeMotion>
        )
      ) : null}
      {working ? null : (
        <div className={styles.actions}>
          {state.step === "ready" ? (
            <Button ref={saveRef} block="mobile" onClick={() => download([state.copy.file])}>
              <Icon name="download" />
              {t.save}
            </Button>
          ) : null}
          {state.step === "ready" && state.copy.missing === 0 ? null : (
            <Button variant={state.step === "ready" ? "secondary" : "primary"} block="mobile" onClick={prepare}>
              {state.step === "ready" ? null : <Icon name="download" />}
              {state.step === "ready" ? t.again : t.prepare}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
