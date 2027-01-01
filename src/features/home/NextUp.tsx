"use client";

import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { InfoName } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { kindOf, type Reminder, reminderData, type RemindersData } from "@/features/agenda/reminders";
import { markableFrom, reminderIcons, useReminderMenu, vaccineHref } from "@/features/agenda/useReminderMenu";
import { formatDayMonth, formatDayShort, formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import styles from "./NextUp.module.css";

/** El dato grande de la tarjeta y su etiqueta: cuándo toca y si ya es hora. */
function describe(item: Reminder, today: string): { big: string; size: "time" | "word" | "phrase"; status: string | null; due: boolean } {
  const { chip } = getMessages().agenda;
  const time = item.kind === "dose" ? item.times[0]! : item.kind === "visit" ? item.visit.time : null;
  const day = item.days === 0 ? chip.today : item.days === 1 ? chip.tomorrow : chip.inDays(item.days);

  if (item.snoozed) {
    const now = item.snoozed.date === today;
    const when = now ? formatTime(item.snoozed.time) : formatDayMonth(item.snoozed.date);
    return { big: now ? when : day, size: now ? "time" : "word", status: chip.snoozed(when), due: false };
  }
  if (item.kind === "visit" && item.days < 0) return { big: chip.passed, size: "phrase", status: null, due: false };
  if (item.days < 0) return { big: time ? formatTime(time) : formatDayMonth(item.date), size: time ? "time" : "phrase", status: chip.late(-item.days), due: true };
  if (item.days > 0) return { big: day, size: "word", status: formatDayShort(item.day), due: false };
  // Hoy: una toma, desde su hora; una vacuna, todo el día.
  const due = item.kind === "vaccine" || item.kind === "parasite" || (item.kind === "dose" && item.late);
  return time
    ? { big: formatTime(time), size: "time", status: due ? chip.now : chip.today, due }
    : { big: chip.today, size: "word", status: due ? chip.now : null, due };
}

/** El segundo renglón: la dosis, o la fecha y la hora si lo grande no las dice. */
function detail(item: Reminder, today: string): string {
  if (item.kind === "dose") return [item.dose, item.days > 0 ? item.times.map(formatTime).join(", ") : null].filter(Boolean).join(" · ");
  if (item.kind === "visit") return item.days === 0 ? "" : reminderData(item, "", today);
  return "";
}

/**
 * «Lo que sigue» (maqueta limpia, 28 dic 2026): lo más urgente de todas las
 * mascotas, con el único acento de la pantalla en su botón. Al tocar los datos
 * salen todas sus opciones (posponer, omitir, archivar…). Sin nada pendiente va
 * `children`, aquí mismo para que «Deshacer» siga a la vista al marcar lo último.
 * `own`: en el perfil ya se sabe de quién es; en vez de su foto va el icono del cuidado.
 */
export function NextUp({ item, data, own, children }: { item: Reminder | null; data: RemindersData; own?: boolean; children: ReactNode }) {
  const menu = useReminderMenu(data);
  return (
    <>
      {item ? <NextCard key={item.key} item={item} data={data} menu={menu} own={own} /> : children}
      {menu.element}
    </>
  );
}

/** La tarjeta sola, para quien ya tiene las opciones (`menu`), como la Agenda. */
export function NextCard({
  item,
  data,
  menu,
  own = false,
  photo = true,
}: {
  item: Reminder;
  data: RemindersData;
  menu: ReturnType<typeof useReminderMenu>;
  own?: boolean;
  /** Con su personaje arriba, la foto sobra. */
  photo?: boolean;
}) {
  const t = getMessages().home.next;
  const pet = data.animals.find((animal) => animal.id === item.animalId);
  const { big, size, status, due } = describe(item, data.today);
  const more = detail(item, data.today);
  const today = item.days <= 0 && !item.snoozed;
  // Su nombre se toca aparte: explica qué es, no abre las opciones.
  const purpose = item.kind === "vaccine" ? item.purpose : null;
  const waits = item.kind === "dose" && item.tutor && !item.view.canMark;

  const action =
    item.kind === "dose" && item.ids.length === 1 && item.view.canMark ? (
      <Button block variant="next" onClick={() => menu.mark(item)}>
        {t.give}
      </Button>
    ) : item.kind === "vaccine" && item.tutor && today ? (
      <ButtonLink block variant="next" href={vaccineHref(item)}>
        {t.vaccine}
      </ButtonLink>
    ) : item.kind === "parasite" && item.tutor && today ? (
      <Button block variant="next" onClick={() => menu.give(item)}>
        {getMessages().agenda.menu.parasiteGiven}
      </Button>
    ) : item.kind === "visit" && item.tutor && item.days < 0 ? (
      <Button block variant="next" onClick={() => menu.tell(item)}>
        {t.visit}
      </Button>
    ) : (
      <Button block variant="neutral" aria-haspopup="dialog" onClick={(event) => menu.openMenu(item, event.currentTarget)}>
        {t.options}
      </Button>
    );

  return (
    <section aria-label={t.title} className={`${styles.card} enter`} data-leaving={menu.isLeaving(item.key) || undefined}>
      <div className={styles.head}>
        <h2 className={styles.kicker}>
          {t.title}
        </h2>
        {status ? (
          <span className={styles.status} data-due={due || undefined}>
            {status}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        className={styles.what}
        aria-haspopup="dialog"
        aria-expanded={menu.openKey === item.key}
        onClick={(event) => menu.openMenu(item, event.currentTarget)}
      >
        <span className={styles.data}>
          <span className={styles.kind}>
            <Icon name={reminderIcons[item.kind]} />
            {kindOf(item, own ? undefined : pet?.name)}
          </span>{" "}
          <span className={styles.big} data-size={size}>
            {big}
          </span>{" "}
          {purpose ? null : (
            <span className={styles.line}>
              <b>{item.title}</b>
              {more ? ` · ${more}` : null}
            </span>
          )}
        </span>
        {own ? (
          <span className={`${styles.icon} grain`} aria-hidden="true">
            <Icon name={reminderIcons[item.kind]} />
          </span>
        ) : pet && photo ? (
          <PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} className={styles.face} />
        ) : null}
      </button>
      {purpose ? (
        <div className={styles.named}>
          <InfoName name={item.title} label={getMessages().health.detail.purpose(item.title)} text={purpose} />
        </div>
      ) : null}
      {waits ? <p className={styles.hint}>{markableFrom(item)}</p> : null}
      {(item.kind === "vaccine" || item.kind === "parasite") && item.suggested ? <p className={styles.hint}>{getMessages().agenda.menu.suggestedDate}</p> : null}
      {action}
    </section>
  );
}
