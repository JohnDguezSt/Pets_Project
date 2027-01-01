"use client";

import { ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { isPassedVisit, kindName, type Reminder, reminderMeta, type RemindersData } from "@/features/agenda/reminders";
import { reminderIcons, type useReminderMenu } from "@/features/agenda/useReminderMenu";
import { formatDayMonthShort, formatTime } from "@/features/treatments/format";
import { vetOf } from "@/features/visits/visit-view";
import { getMessages } from "@/i18n";
import styles from "./Rows.module.css";

/** Lo que va en negrita a la derecha: la hora si es hoy; si no, cuántos días faltan. */
function rowWhen(item: Reminder, today: string): { text: string; due: boolean } {
  const { chip } = getMessages().agenda;
  if (item.snoozed)
    return { text: chip.snoozed(item.snoozed.date === today ? formatTime(item.snoozed.time) : formatDayMonthShort(item.snoozed.date)), due: false };
  if (isPassedVisit(item)) return { text: chip.passed, due: false };
  if (item.days < 0) return { text: chip.late(-item.days), due: true };
  if (item.kind === "dose" && item.late) return { text: chip.now, due: true };
  if (item.days === 0) {
    const time = item.kind === "dose" ? item.times[0] : item.kind === "visit" ? item.visit.time : null;
    return { text: time ? formatTime(time) : chip.today, due: item.kind === "vaccine" || item.kind === "parasite" };
  }
  return { text: item.days === 1 ? chip.tomorrow : getMessages().home.after.inDays(item.days), due: false };
}

/**
 * Los cuidados por venir, cada uno en su contenedor (Inicio y el perfil). Al
 * tocar uno salen sus opciones, las de `menu`.
 */
export function ReminderRows({
  items,
  data,
  menu,
  own = false,
}: {
  items: readonly Reminder[];
  data: RemindersData;
  menu: ReturnType<typeof useReminderMenu>;
  /** En el perfil: sin el nombre de la mascota, con quién es la cita y si la fecha es sugerida. */
  own?: boolean;
}) {
  return (
    <ul role="list" aria-label={getMessages().home.after.listLabel} className={styles.list} data-phone={own ? undefined : "3"}>
      {items.map((item) => {
        const pet = own ? "" : menu.petName(item.animalId);
        const when = rowWhen(item, data.today);
        // La hora de hoy ya está a la derecha.
        const meta = item.kind === "dose" && item.days === 0 ? [kindName(item), pet, item.dose].filter(Boolean).join(" · ") : reminderMeta(item, pet, data.today);
        const more = !own
          ? null
          : item.kind === "visit"
            ? (vetOf(item.visit, data.vets)?.name ?? item.visit.veterinarian)
            : (item.kind === "vaccine" || item.kind === "parasite") && item.suggested
              ? getMessages().health.summary.suggested
              : null;
        return (
          <ViewTransition key={item.key} enter="rowIn" exit="rowOut" default="none">
            <li data-leaving={menu.isLeaving(item.key) || undefined}>
              <button
                type="button"
                className={styles.row}
                aria-haspopup="dialog"
                aria-expanded={menu.openKey === item.key}
                onClick={(event) => menu.openMenu(item, event.currentTarget)}
              >
                <span className={`${styles.art} grain`} aria-hidden="true">
                  <Icon name={reminderIcons[item.kind]} />
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>{item.title}</span> {[meta, more].filter(Boolean).join(" · ")}
                </span>{" "}
                <span className={styles.when} data-due={when.due || undefined}>
                  {when.text}
                </span>
              </button>
            </li>
          </ViewTransition>
        );
      })}
    </ul>
  );
}
