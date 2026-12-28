"use client";

import type { ReactNode } from "react";
import type { Reminder, RemindersData } from "@/features/agenda/reminders";
import { useReminderMenu } from "@/features/agenda/useReminderMenu";
import { getMessages } from "@/i18n";
import { HomeSection } from "./HomeSection";
import { ReminderRows } from "./ReminderRows";
import styles from "./Rows.module.css";

type AfterListProps = {
  items: readonly Reminder[];
  data: RemindersData;
  /** Lo que dice el enlace a la Agenda. */
  link: string;
  className?: string;
  children: ReactNode;
};

/**
 * Los cuidados que vienen después de «lo que sigue», en Inicio. Sin ninguno va
 * `children`, aquí mismo para que «Deshacer» siga a la vista.
 */
export function AfterList({ items, data, link, className, children }: AfterListProps) {
  const menu = useReminderMenu(data);
  return (
    <>
      {items.length > 0 ? (
        <HomeSection title={getMessages().home.after.title} link={{ href: "/agenda", label: link }} className={className}>
          <ReminderRows items={items} data={data} menu={menu} />
        </HomeSection>
      ) : (
        children
      )}
      <div className={styles.overlays}>{menu.element}</div>
    </>
  );
}

/** Lo mismo en el Resumen de una mascota, sin título: la pestaña ya lo dice. */
export function PetReminders({ items, data }: { items: readonly Reminder[]; data: RemindersData }) {
  const menu = useReminderMenu(data);
  return (
    <>
      {items.length > 0 ? <ReminderRows own items={items} data={data} menu={menu} /> : null}
      <div className={styles.overlays}>{menu.element}</div>
    </>
  );
}
