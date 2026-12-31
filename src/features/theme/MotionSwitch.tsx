"use client";

import { useOptimistic, useSyncExternalStore, useTransition } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Switch } from "@/design-system/primitives";
import { setShowAnimations } from "@/features/account/actions";
import { getMessages } from "@/i18n";
import { applyMotion, REDUCED } from "./motion";
import styles from "./MotionSwitch.module.css";

function subscribe(onChange: () => void) {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** «Animaciones»: al tocarlo se mueve o se detiene toda la app, y el paisaje de muestra. Sin elegir, manda el dispositivo. */
export function MotionSwitch({ person, saved }: { person: string; saved: boolean | null }) {
  const t = getMessages().account;
  const [chosen, setChosen] = useOptimistic(saved);
  const [saving, run] = useTransition();
  const { toast, notify } = useToast();
  const reduced = useSyncExternalStore(
    subscribe,
    () => matchMedia(REDUCED).matches,
    () => false,
  );
  const on = chosen ?? !reduced;

  const change = (next: boolean) => {
    applyMotion(person, next, true);
    run(async () => {
      setChosen(next);
      const error = await setShowAnimations(next).catch(() => t.unexpected);
      if (!error) return;
      applyMotion(person, saved, true);
      notify(error);
    });
  };

  return (
    <>
      <div className={styles.scene} aria-hidden="true">
        <span className={styles.sun} />
        <svg viewBox="0 0 190 72" className={styles.cloud} focusable="false">
          <path d="M20 70C4 70 0 52 14 46C10 26 36 16 50 28C60 4 104 2 112 28C130 14 156 24 154 44C176 42 190 56 178 70Z" />
        </svg>
        <svg viewBox="0 0 300 52" preserveAspectRatio="none" className={styles.hill} focusable="false">
          <path d="M0 24C60 0 120 8 170 22S260 34 300 14V52H0Z" />
        </svg>
      </div>
      <Switch label={t.motion.label} hint={on ? t.motion.on : t.motion.off} checked={on} busy={saving} onCheckedChange={change} />
      <ToastArea toast={toast} />
    </>
  );
}
