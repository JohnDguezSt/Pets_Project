"use client";

import Link from "next/link";
import { type ReactNode, startTransition, useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { InfoName, ToastArea, useToast } from "@/design-system/patterns";
import { Button, Popover } from "@/design-system/primitives";
import { PetSheet } from "@/features/windows/PetSheet";
import { formatDateShort, formatTime, localParts } from "@/features/treatments/format";
import { mapHref, telHref } from "@/features/vets/vet-view";
import { useVisitWindow } from "@/features/visits/useVisitWindow";
import { boosterHref, vetOf, visitHref } from "@/features/visits/visit-view";
import { getMessages } from "@/i18n";
import { correctDose, type DoseResult, endTreatment, markDose, type ReminderAction, setReminder } from "./actions";
import { DoseSheet, type Sheet as DoseSheetState } from "./DoseSheet";
import type { TodayDose } from "./model";
import { type DoseReminder, type Reminder, reminderMeta, type RemindersData, SNOOZE, snoozeDoseUntil, snoozeVaccineDay, type ParasiteReminder, type DayReminder, type VisitReminder } from "./reminders";
import { giveAgain, undoGiven } from "@/features/health/actions";
import { zonedToUtc } from "./zoned";
import styles from "./Reminders.module.css";

/** Desde este ancho las opciones salen junto al recordatorio; en un celular, en una hoja desde abajo. */
const BESIDE = "(width >= 43.75rem)";
/** Hora local a la que vuelve el aviso de una vacuna. */
const VACCINE_HOUR = "09:00";

type Step = "main" | "snooze" | "delete";
type Surface = "popover" | "sheet";

export const reminderIcons = { dose: "pill", vaccine: "syringe", parasite: "shieldCheck", visit: "calendarCheck" } as const satisfies Record<Reminder["kind"], IconName>;

export const detailHref = (item: Reminder) =>
  item.kind === "visit"
    ? visitHref(item.visit)
    : item.kind === "dose"
    ? (`/mis-mascotas/${item.animalId}/tratamientos/${item.treatmentId}` as const)
    : (`/mis-mascotas/${item.animalId}/registros/${item.recordId}` as const);

export const vaccineHref = (item: Reminder) =>
  `/mis-mascotas/${item.animalId}/registrar/vacuna?nombre=${encodeURIComponent(item.title)}` as const;

export const parasiteHref = (item: Reminder) => `/mis-mascotas/${item.animalId}/registrar/desparasitar` as const;

/** «8:00»: desde cuándo se puede marcar una toma que aún no toca (una hora antes). */
export function markableFrom(item: DoseReminder): string {
  const [hours = 0, minutes = 0] = (item.times[0] ?? "").split(":").map(Number);
  const from = getMessages().agenda.menu.markableFrom;
  const time = `${String((hours + 23) % 24).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return item.days === 0 && hours > 0 ? from.today(formatTime(time)) : from.otherDay;
}

/**
 * Opciones de un recordatorio, iguales en Inicio y en la Agenda: marcar,
 * posponer, leer, archivar, eliminar. En computadora y tableta salen en una
 * ventanita junto al recordatorio; en celular, en una hoja desde abajo.
 * Todo se puede deshacer desde el aviso, salvo terminar un tratamiento.
 */
export function useReminderMenu(data: Pick<RemindersData, "today" | "timeZone" | "animals" | "vets">) {
  const t = getMessages().agenda;
  const uid = useId();
  const { toast, notify: show } = useToast();
  // Se conserva al cerrar: la ventana sigue mostrando lo mismo mientras sale.
  const [item, setItem] = useState<Reminder | null>(null);
  const [surface, setSurface] = useState<Surface>("popover");
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("main");
  /** Cuándo se pidió posponer: a partir de ahí se dice a qué hora volvería. */
  const [asked, setAsked] = useState(0);
  const [doseSheet, setDoseSheet] = useState<DoseSheetState>(null);
  const anchor = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [, run] = useTransition();
  /** Recordatorios que ya se van de la lista mientras el servidor lo confirma. */
  const [leaving, leave] = useOptimistic<string[], string>([], (keys, key) => [...keys, key]);

  const petName = (animalId: string) => data.animals.find((animal) => animal.id === animalId)?.name ?? "";
  const what = (dose: TodayDose) => `${dose.medication} · ${petName(dose.animalId)}`;
  const close = () => setOpen(false);
  const closeToAnchor = () => {
    close();
    anchor.current?.focus();
  };

  // Al abrir y en cada paso, el foco va a la primera opción.
  const key = item?.key;
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
  }, [open, step, key]);

  const notify = (text: string, undo?: () => Promise<{ error: string | null }>) =>
    show(
      <>
        <span>{text}</span>
        {undo ? <Undo run={undo} onDone={(error) => notify(error ?? t.undone)} /> : null}
      </>,
    );

  const visitWindow = useVisitWindow({ today: data.today, vets: data.vets, notify });

  /** Hace algo con el aviso; `away` si deja de estar en esta lista. */
  const change = (target: DoseReminder | DayReminder, action: ReminderAction, text: string, back: ReminderAction | null, { until, away = false }: { until?: string; away?: boolean } = {}) => {
    const which = target.kind === "dose" ? { doseIds: target.ids } : { recordId: target.recordId, targets: target.kind === "parasite" ? target.targets : undefined };
    close();
    run(async () => {
      if (away) leave(target.key);
      const { error } = await setReminder({ ...which, action, until });
      notify(error ?? text, error || !back ? undefined : () => setReminder({ ...which, action: back }));
    });
  };

  const unmark = async (id: string) => {
    const result = await correctDose({ doseId: id, status: "pending" });
    return { error: result.ok ? null : "message" in result ? result.message : t.errors.unexpected };
  };

  const mark = (target: DoseReminder) => {
    close();
    run(async () => {
      leave(target.key);
      const result: DoseResult = await markDose({ doseId: target.view.id, status: "given" });
      if (result.ok) notify(t.toastGiven(what(target.view)), () => unmark(target.view.id));
      else if ("already" in result) startTransition(() => setDoseSheet({ kind: "already", dose: target.view, givenTime: result.already.givenAt }));
      else notify(result.message);
    });
  };

  /** Se le dio lo mismo hoy: queda registrado y la próxima fecha se pone sola. */
  const give = (target: ParasiteReminder) => {
    close();
    run(async () => {
      leave(target.key);
      const result = await giveAgain(target.animalId, target.recordId);
      if ("error" in result) return notify(result.error);
      const { id } = result;
      notify(t.menu.parasiteDone(result.next && formatDateShort(result.next)), id ? () => undoGiven(id) : undefined);
    });
  };

  const reopen = (target: DoseReminder) => {
    close();
    run(async () => {
      leave(target.key);
      const { error } = await unmark(target.view.id);
      notify(error ?? t.toastUndone);
    });
  };

  const finish = (target: DoseReminder) => {
    close();
    run(async () => {
      leave(target.key);
      const { error } = await endTreatment(target.treatmentId);
      notify(error ?? t.menu.treatmentEnded(target.title));
    });
  };

  const openSheet = (sheet: DoseSheetState) => {
    close();
    setDoseSheet(sheet);
  };

  const openMenu = (next: Reminder, button: HTMLElement) => {
    if (open && item?.key === next.key) return close();
    anchor.current = button;
    setItem(next);
    setStep("main");
    setSurface(window.matchMedia(BESIDE).matches ? "popover" : "sheet");
    setOpen(true);
  };

  const option = (icon: IconName, label: ReactNode, onClick: () => void, extra: { tone?: "danger" | "primary"; more?: boolean; when?: string } = {}) => (
    <button type="button" className={styles.option} data-tone={extra.tone} onClick={onClick}>
      <Icon name={icon} />
      {label}
      {extra.when ? <span className={styles.when}>{extra.when}</span> : null}
      {extra.more ? <Icon name="chevronRight" className={styles.more} /> : null}
    </button>
  );

  const optionLink = (icon: IconName, label: string, href: string, extra: { tone?: "primary"; outside?: boolean; download?: boolean } = {}) => {
    const look = { href, className: styles.option, "data-tone": extra.tone, onClick: close };
    const content = (
      <>
        <Icon name={icon} />
        {label}
      </>
    );
    // El teléfono y el mapa son de otra app; el calendario, un archivo.
    return extra.outside || extra.download ? (
      <a {...look} {...(extra.download ? { download: true } : href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
        {content}
      </a>
    ) : (
      <Link {...look}>{content}</Link>
    );
  };

  const visitOptions = (current: VisitReminder) => {
    const { visit } = current;
    const vet = vetOf(visit, data.vets);
    const past = current.days < 0;
    const tv = getMessages().visits.page;
    const pet = petName(current.animalId);
    return (
      <>
        {current.tutor && current.days <= 0
          ? option(
              "circleCheck",
              past ? tv.howWasIt : tv.went,
              () => {
                close();
                visitWindow.tell(visit, pet);
              },
              { tone: "primary" },
            )
          : null}
        {optionLink("calendarCheck", t.menu.seeVisit, visitHref(visit), { tone: current.tutor && current.days <= 0 ? undefined : "primary" })}
        {vet?.phone ? optionLink("phone", getMessages().vets.call, telHref(vet.phone), { outside: true }) : null}
        {vet?.address ? optionLink("mapPin", getMessages().vets.directions, mapHref(vet), { outside: true }) : null}
        {past ? null : optionLink("calendarPlus", tv.calendar, `${visitHref(visit)}/calendario`, { download: true })}
        {current.tutor ? (
          <>
            <div className={styles.separator} role="presentation" />
            {option("calendar", tv.change, () => {
              close();
              visitWindow.change(visit, pet);
            })}
            {option(
              "ban",
              past ? tv.missed : tv.cancelLong,
              () => {
                close();
                visitWindow.cancel(visit, pet);
              },
              { tone: "danger" },
            )}
          </>
        ) : null}
      </>
    );
  };

  const main = (current: DoseReminder | DayReminder) => {
    const dose = current.kind === "dose" ? current : null;
    const single = dose?.ids.length === 1 ? dose : null;
    return (
      <>
        {current.state === "pending" ? (
          <>
            {single?.view.canMark ? option("circleCheck", t.menu.given, () => mark(single), { tone: "primary" }) : null}
            {dose?.tutor && !dose.view.canMark ? <p className={styles.hint}>{markableFrom(dose)}</p> : null}
            {current.kind !== "dose" && current.suggested ? <p className={styles.hint}>{t.menu.suggestedDate}</p> : null}
            {current.kind === "parasite" && current.tutor ? (
              <>
                {option("circleCheck", t.menu.parasiteGiven, () => give(current), { tone: "primary" })}
                {optionLink("pencil", t.menu.parasiteOther, parasiteHref(current))}
              </>
            ) : null}
            {current.kind === "vaccine" && current.tutor ? (
              <Link href={vaccineHref(current)} className={styles.option} data-tone="primary" onClick={close}>
                <Icon name="circleCheck" />
                {t.menu.vaccineGiven}
              </Link>
            ) : null}
            {current.kind === "vaccine" && current.tutor && current.date < data.today
              ? optionLink("calendarPlus", getMessages().visits.form.submit, boosterHref(current.animalId, current.title))
              : null}
            {option("clock", t.menu.snooze, () => {
              setAsked(Date.now());
              setStep("snooze");
            }, { more: true })}
            {current.snoozed ? option("undo", t.menu.unsnooze, () => change(current, "unsnooze", t.menu.unsnoozed, null)) : null}
            {current.read ? null : option("eye", t.menu.read, () => change(current, "read", t.menu.readDone, "unread"))}
            {single?.tutor ? option("ban", t.menu.skip, () => openSheet({ kind: "skip", dose: single.view })) : null}
          </>
        ) : null}
        {current.state === "done" && dose?.view.canCorrect ? (
          <>
            {dose.view.extra ? null : option("undo", t.menu.unmark, () => reopen(dose))}
            {option("pencil", t.correct, () => openSheet({ kind: "correct", dose: dose.view }))}
          </>
        ) : null}
        {current.state === "archived" ? option("rotateCcw", t.menu.restore, () => change(current, "restore", t.menu.restored, "archive", { away: true })) : null}
        <Link href={detailHref(current)} className={styles.option} onClick={close}>
          <Icon name="bookOpen" />
          {dose ? t.menu.seeTreatment : t.menu.seeRecord}
        </Link>
        {current.state === "done" ? null : (
          <>
            <div className={styles.separator} role="presentation" />
            {current.state === "pending" ? option("archive", t.menu.archive, () => change(current, "archive", t.menu.archived, "restore", { away: true })) : null}
            {option(
              "trash",
              t.menu.remove,
              () => {
                setStep("delete");
                setSurface("sheet");
              },
              { tone: "danger" },
            )}
          </>
        )}
      </>
    );
  };

  const snooze = (current: DoseReminder | DayReminder) => {
    const back = (until: string) => {
      const { date, time } = localParts(until, data.timeZone);
      return date === data.today ? formatTime(time) : formatDateShort(date);
    };
    const choices =
      current.kind === "dose"
        ? SNOOZE.dose.map((minutes) => ({ label: t.menu.snoozeMinutes[minutes], when: back(snoozeDoseUntil(current, minutes, new Date(asked))), until: () => snoozeDoseUntil(current, minutes, new Date()) }))
        : SNOOZE.vaccine.map((days) => ({
            label: t.menu.snoozeDays[days],
            when: formatDateShort(snoozeVaccineDay(current, days, data.today)),
            until: () => zonedToUtc(snoozeVaccineDay(current, days, data.today), VACCINE_HOUR, data.timeZone),
          }));
    return (
      <>
        {choices.map(({ label, when, until }) => (
          <div key={label}>{option("clock", label, () => change(current, "snooze", t.menu.snoozed, "unsnooze", { until: until() }), { when })}</div>
        ))}
        <div className={styles.separator} role="presentation" />
        {option("chevronLeft", t.menu.back, () => setStep("main"))}
      </>
    );
  };

  const remove = (current: DoseReminder | DayReminder) => {
    const dismiss = () => change(current, "dismiss", t.menu.removed, "restore", { away: true });
    const dose = current.kind === "dose" && current.tutor ? current : null;
    return (
      <>
        <p className={styles.removeText}>{dose ? t.menu.removeDoseText : current.kind === "parasite" ? t.menu.removeParasiteText : t.menu.removeText}</p>
        <div className={styles.removeButtons}>
          {dose ? (
            <>
              {dose.ids.length === 1 ? (
                <Button block variant="secondary" onClick={() => openSheet({ kind: "skip", dose: dose.view })}>
                  {t.menu.skipOnly}
                </Button>
              ) : null}
              <Button block variant="secondary" onClick={dismiss}>
                {t.menu.removeOnly}
              </Button>
              <Button block variant="danger" onClick={() => finish(dose)}>
                {t.menu.endTreatment}
              </Button>
            </>
          ) : (
            <Button block variant="danger" onClick={dismiss}>
              {t.menu.removeConfirm}
            </Button>
          )}
          <Button block variant="ghost" onClick={close}>
            {getMessages().ui.cancel}
          </Button>
        </div>
      </>
    );
  };

  const heading = item ? (step === "snooze" ? t.menu.snoozeTitle : step === "delete" ? t.menu.removeTitle(item.title) : item.title) : "";
  const detail = item
    ? step === "snooze"
      ? item.kind === "dose"
        ? t.menu.snoozeDoseText
        : item.kind === "parasite"
          ? t.menu.snoozeParasiteText
          : t.menu.snoozeVaccineText
      : reminderMeta(item, petName(item.animalId), data.today)
    : "";
  const purpose = item?.kind === "vaccine" && step === "main" ? item.purpose : null;
  const title = purpose ? <InfoName name={heading} label={getMessages().health.detail.purpose(heading)} text={purpose} /> : heading;
  const visitVet = item?.kind === "visit" ? (vetOf(item.visit, data.vets)?.name ?? item.visit.veterinarian) : null;
  const options = item ? (
    <div ref={list} key={`${item.key}-${step}`} className={`${styles.options} enter`} data-sheet={surface === "sheet" || undefined}>
      {item.kind === "visit" ? visitOptions(item) : step === "snooze" ? snooze(item) : step === "delete" ? remove(item) : main(item)}
    </div>
  ) : null;

  const element = (
    <>
      <Popover
        id={`${uid}menu`}
        open={open && surface === "popover"}
        anchorRef={anchor}
        onDismiss={close}
        role="dialog"
        aria-labelledby={`${uid}menu-title`}
        aria-hidden={surface === "sheet" || undefined}
        className={styles.menu}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          closeToAnchor();
        }}
      >
        <div className={styles.menuHead}>
          <b id={`${uid}menu-title`} className={styles.menuTitle}>
            {surface === "popover" ? title : heading}
          </b>
          {detail}
          {visitVet ? (
            <>
              <br />
              {visitVet}
            </>
          ) : null}
        </div>
        {surface === "popover" ? options : null}
      </Popover>
      <PetSheet open={open && surface === "sheet"} petId={item?.animalId} title={surface === "sheet" ? title : heading} onClose={close}>
        {step === "delete" ? null : <p className={styles.removeText}>{[detail, visitVet].filter(Boolean).join(" · ")}</p>}
        {surface === "sheet" ? options : null}
      </PetSheet>
      <DoseSheet sheet={doseSheet} petName={(dose) => petName(dose.animalId)} onClose={() => setDoseSheet(null)} onDone={(text, id) => notify(text, id ? () => unmark(id) : undefined)} onSheet={setDoseSheet} />
      {visitWindow.element}
      <ToastArea toast={toast} />
    </>
  );

  return {
    element,
    openMenu,
    mark,
    give,
    reopen,
    petName,
    /** Contar cómo les fue en una cita que ya pasó. */
    tell: (visit: VisitReminder) => visitWindow.tell(visit.visit, petName(visit.animalId)),
    /** El recordatorio cuya ventanita está abierta. */
    openKey: open ? item?.key : undefined,
    isLeaving: (key: string) => leaving.includes(key),
  };
}

function Undo({ run, onDone }: { run: () => Promise<{ error: string | null }>; onDone: (error: string | null) => void }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className={styles.undo} disabled={pending} onClick={() => start(async () => onDone((await run()).error))}>
      {getMessages().agenda.undo}
    </button>
  );
}
