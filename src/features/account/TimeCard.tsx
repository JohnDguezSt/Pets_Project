"use client";

import { useEffect, useId, useOptimistic, useState, useTransition } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Select } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { setTimeZone } from "./actions";
import { timeZoneOptions } from "./time-zones";

const MINUTE = 60_000;

/** La hora de ahora en la zona elegida: se ve al momento si es la correcta. Se guarda al elegirla. */
export function TimeCard({ timeZone }: { timeZone: string }) {
  const t = getMessages().account;
  const id = useId();
  const [zone, setZone] = useOptimistic(timeZone);
  const [, run] = useTransition();
  const { toast, notify } = useToast();
  // El servidor no sabe a qué hora se verá: llega al abrir, y se mueve cada minuto.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, MINUTE - (Date.now() % MINUTE));
    };
    timer = setTimeout(tick);
    return () => clearTimeout(timer);
  }, []);

  const choose = (next: string) => {
    if (next === zone) return;
    run(async () => {
      setZone(next);
      const error = await setTimeZone(next).catch(() => t.unexpected);
      notify(error ?? t.saved);
    });
  };

  return (
    <div className={styles.time}>
      <p className={styles.clock}>
        {now ? (
          <time key={zone} className={styles.clockNow}>
            {new Intl.DateTimeFormat("es-MX", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now)}
          </time>
        ) : null}
      </p>
      <label htmlFor={id} className="visuallyHidden">
        {t.profile.timeZone}
      </label>
      <Select id={id} options={timeZoneOptions(timeZone)} value={zone} onValueChange={choose} />
      <ToastArea toast={toast} />
    </div>
  );
}
