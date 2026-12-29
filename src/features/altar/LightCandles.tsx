"use client";

import { useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { lightCandles } from "./actions";
import styles from "./Altar.module.css";

/** «Encender las velas», o cuánto duran si ya lo están. Se apagan solas, sin avisos. */
export function LightCandles({ animalId, candles, lit, light = false }: { animalId: string; candles: number; lit: boolean; /** Sobre una tarjeta clara. */ light?: boolean }) {
  const t = getMessages().altar;
  const [pending, run] = useTransition();
  const { toast, notify } = useToast();
  return (
    <>
      {lit ? (
        <p className={`${styles.lit} enterCalm`} data-light={light || undefined} role="status">
          <Icon name="flame" />
          {t.lit(candles)}
        </p>
      ) : (
        <Button
          className={light ? undefined : styles.white}
          loading={pending}
          loadingLabel={t.lighting}
          onClick={() =>
            run(async () => {
              const error = await lightCandles(animalId).catch(() => t.failed);
              if (error) notify(error);
            })
          }
        >
          <Icon name="flame" />
          {t.light(candles)}
        </Button>
      )}
      <ToastArea toast={toast} />
    </>
  );
}
