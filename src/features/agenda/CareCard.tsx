"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Carved } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { getMessages } from "@/i18n";
import { type Reminder, reminderMeta, type RemindersData } from "./reminders";
import { DueChip, useReminderMenu } from "./useReminderMenu";
import styles from "./CareCard.module.css";

/** En Inicio no hace falta más: el resto está en la Agenda. */
const MAX_ROWS = 40;
/** En un celular se ven los primeros; el botón lleva a los demás. */
const PHONE_ROWS = 5;

/**
 * «Próximos cuidados» de Inicio (maqueta aprobada el 25 dic 2026): atrasados
 * primero, con su vigencia siempre a la vista. Sin botón de marcar: al tocar
 * un cuidado salen sus opciones. En computadora la lista tiene su propio scroll.
 */
export function CareCard({ data, className }: { data: RemindersData; className?: string }) {
  const t = getMessages().home.nextCare;
  const menu = useReminderMenu(data);
  const pending = data.reminders.filter((item) => item.state === "pending" && !item.repeat);
  const canRegister = data.animals.filter((animal) => animal.canMark);

  return (
    <>
    <Carved className={className ? `${styles.card} ${className}` : styles.card} aria-label={t.title}>
      <div className={styles.head}>
        <h2 className={styles.title}>
          {t.title}
          {pending.length > 2 ? (
            <span className={styles.count}>
              {pending.length}
              <span className="visuallyHidden"> {t.reminders}</span>
            </span>
          ) : null}
        </h2>
      </div>
      <Link href="/agenda" data-cut="pill" className={styles.agenda} aria-label={t.seeAgenda}>
        <span className={styles.wideText}>{t.seeAgenda}</span>
        <span className={styles.phoneText}>{t.agenda}</span>
        <Icon name="arrowRight" />
      </Link>
      {pending.length > 0 ? (
        <>
          {/* Con scroll propio en computadora: el teclado también puede recorrerla. */}
          <ul role="list" tabIndex={0} aria-label={t.listLabel} className={styles.list}>
            {pending.slice(0, MAX_ROWS).map((item) => (
              <ViewTransition key={item.key} enter="rowIn" exit="rowOut" default="none">
                <li className={styles.row} data-leaving={menu.isLeaving(item.key) || undefined}>
                  <CareRow item={item} data={data} petName={menu.petName(item.animalId)} open={menu.openKey === item.key} onOpen={menu.openMenu} />
                </li>
              </ViewTransition>
            ))}
            {pending.length < PHONE_ROWS ? (
              <li className={`${styles.row} ${styles.soon}`}>
                <span className={styles.art} aria-hidden="true">
                  <Icon name="weight" />
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>{t.weight}</span>
                  {t.weightText}
                </span>
                <span className={styles.tag}>{getMessages().nav.soon}</span>
              </li>
            ) : null}
          </ul>
          {pending.length > PHONE_ROWS ? (
            <ButtonLink href="/agenda" variant="secondary" className={styles.all}>
              {t.seeCount(pending.length)}
            </ButtonLink>
          ) : null}
        </>
      ) : (
        <div className={`${styles.empty} enter`}>
          <p className={styles.emptyTitle}>{data.animals.length > 0 ? t.emptyTitle : t.noPetsTitle}</p>
          <p>{data.animals.length > 0 ? t.empty : t.noPetsText}</p>
          {data.animals.length === 0 ? (
            <ButtonLink href="/mis-mascotas/nueva">
              <Icon name="plus" />
              {t.addPet}
            </ButtonLink>
          ) : canRegister.length > 0 ? (
            <RegisterMenu animals={canRegister} block={false} />
          ) : null}
        </div>
      )}
    </Carved>
    {menu.element}
    </>
  );
}

function CareRow({
  item,
  data,
  petName,
  open,
  onOpen,
}: {
  item: Reminder;
  data: RemindersData;
  petName: string;
  open: boolean;
  onOpen: (item: Reminder, button: HTMLElement) => void;
}) {
  return (
    <button type="button" className={styles.open} aria-haspopup="dialog" aria-expanded={open} onClick={(event) => onOpen(item, event.currentTarget)}>
      <span className={styles.art} data-unread={!item.read || undefined} aria-hidden="true">
        <Icon name={item.kind === "dose" ? "pill" : "syringe"} />
      </span>
      <span className={styles.main}>
        <span className={styles.text}>
          <span className={styles.name}>
            {item.title}
            {item.read ? null : <span className="visuallyHidden"> ({getMessages().agenda.unread})</span>}
          </span>
          {reminderMeta(item, petName, data.today)}
        </span>
        <DueChip item={item} today={data.today} />
      </span>
      <Icon name="ellipsis" className={styles.more} />
    </button>
  );
}
