"use client";

import { type ReactNode, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { isPassedVisit, type Reminder, reminderMeta, type RemindersData } from "@/features/agenda/reminders";
import { reminderIcons, useReminderMenu } from "@/features/agenda/useReminderMenu";
import { formatDayMonthShort, formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { HomeSection } from "./HomeSection";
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
    return { text: time ? formatTime(time) : chip.today, due: item.kind === "vaccine" };
  }
  return { text: item.days === 1 ? chip.tomorrow : getMessages().home.after.inDays(item.days), due: false };
}

type AfterListProps = {
  items: readonly Reminder[];
  data: RemindersData;
  /** Lo que dice el enlace a la Agenda. */
  link: string;
  className?: string;
  children: ReactNode;
};

/**
 * Los cuidados que vienen después, cada uno en su contenedor. Al tocar uno salen
 * sus opciones. Sin ninguno va `children`, aquí mismo para que «Deshacer» siga a la vista.
 */
export function AfterList({ items, data, link, className, children }: AfterListProps) {
  const t = getMessages().home.after;
  const menu = useReminderMenu(data);
  return (
    <>
      {items.length > 0 ? (
        <HomeSection title={t.title} link={{ href: "/agenda", label: link }} className={className}>
          <ul role="list" aria-label={t.listLabel} className={styles.list} data-phone="3">
            {items.map((item) => {
              const pet = menu.petName(item.animalId);
              const when = rowWhen(item, data.today);
              // La hora de hoy ya está a la derecha.
              const meta = item.kind === "dose" && item.days === 0 ? `${pet} · ${item.dose}` : reminderMeta(item, pet, data.today);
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
                        <span className={styles.name}>{item.title}</span> {meta}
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
        </HomeSection>
      ) : (
        children
      )}
      <div className={styles.overlays}>{menu.element}</div>
    </>
  );
}
