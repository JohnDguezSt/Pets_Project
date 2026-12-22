"use client";

import Link from "next/link";
import { type KeyboardEvent, type ReactNode, startTransition, useEffect, useId, useRef, useState, useTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, FormField, NoticeMotion, SwapMotion } from "@/design-system/patterns";
import { Button, ButtonLink, Input, RadioGroup, Select } from "@/design-system/primitives";
import { placeholderTone, speciesIcon } from "@/features/animals/species-icon";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { correctDose, type DoseResult, markDose } from "./actions";
import type { AgendaAnimal, AgendaData, Period, TodayDose, UpcomingDay } from "./model";
import styles from "./Agenda.module.css";

type View = "today" | "upcoming";
const PERIODS: readonly { value: Period; icon: IconName }[] = [
  { value: "morning", icon: "sun" },
  { value: "afternoon", icon: "sunset" },
  { value: "night", icon: "moon" },
];
const REASONS = ["refused", "forgot", "vomited", "other"] as const;
const TOAST_MS = 6000;

/** Horas cada 5 minutos para «Corregir» (el control de hora nativo está vetado). */
const TIME_OPTIONS = Array.from({ length: 288 }, (_, n) => {
  const value = `${String(Math.floor(n / 12)).padStart(2, "0")}:${String((n % 12) * 5).padStart(2, "0")}`;
  return { value, label: formatTime(value) };
});

type Toast = { id: number; text: string; undo?: string };
type Sheet = { kind: "skip" | "correct" | "already"; dose: TodayDose; givenTime?: string | null } | null;

/**
 * Agenda (maqueta, sección 16). Pestañas Hoy / Próximos con la pastilla que
 * se desliza (en escritorio se ven las dos columnas) y filtro «Todas / una
 * mascota» que se conserva al cambiar de pestaña y queda en la dirección.
 */
export function AgendaView({
  data,
  initialView,
  initialPet,
  aside,
}: {
  data: AgendaData;
  initialView: View;
  initialPet: string;
  /** Solo en escritorio, bajo Próximos: tratamientos activos de todas las mascotas. */
  aside?: ReactNode;
}) {
  const t = getMessages().agenda;
  const uid = useId();
  const [view, setView] = useState<View>(initialView);
  const [pet, setPet] = useState(initialPet);
  const [toast, setToast] = useState<Toast | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const tabs = useRef<Record<View, HTMLButtonElement | null>>({ today: null, upcoming: null });
  const animals = new Map(data.animals.map((animal) => [animal.id, animal]));

  const syncUrl = (nextView: View, nextPet: string) => {
    const url = new URL(window.location.href);
    if (nextView === "upcoming") url.searchParams.set("vista", "proximos");
    else url.searchParams.delete("vista");
    if (nextPet === "all") url.searchParams.delete("mascota");
    else url.searchParams.set("mascota", nextPet);
    window.history.replaceState(null, "", url);
  };
  const chooseView = (next: View, focus = false) => {
    startTransition(() => setView(next));
    if (focus) tabs.current[next]?.focus();
    syncUrl(next, pet);
  };
  const choosePet = (next: string) => {
    startTransition(() => setPet(next));
    syncUrl(view, next);
  };
  const onTabKey = (event: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "today" : event.key === "End" ? "upcoming" : view === "today" ? "upcoming" : "today";
    chooseView(next, true);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => startTransition(() => setToast(null)), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = (text: string, undo?: string) => startTransition(() => setToast({ id: Date.now(), text, undo }));
  const what = (dose: TodayDose) => `${dose.medication} · ${animals.get(dose.animalId)?.name ?? ""}`;

  const shown = (animalId: string) => pet === "all" || pet === animalId;
  const petName = animals.get(pet)?.name;

  const tab = (value: View, label: string) => (
    <button
      type="button"
      role="tab"
      id={`${uid}${value}-tab`}
      ref={(el) => {
        tabs.current[value] = el;
      }}
      aria-selected={view === value}
      aria-controls={`${uid}${value}-panel`}
      tabIndex={view === value ? 0 : -1}
      className={styles.tab}
      onClick={() => chooseView(value)}
      onKeyDown={onTabKey}
    >
      {label}
    </button>
  );

  return (
    <div className={styles.agenda}>
      <p className={styles.date}>{data.todayLabel}</p>

      <div role="tablist" aria-label={t.tabs} className={styles.tabs} data-view={view}>
        {tab("today", t.today)}
        {tab("upcoming", t.upcoming)}
      </div>

      {data.animals.length > 1 ? (
        <div role="group" aria-label={t.filterLabel} className={styles.filters}>
          {[{ id: "all", name: t.all }, ...data.animals].map((animal) => (
            <button
              key={animal.id}
              type="button"
              className={styles.filter}
              aria-pressed={pet === animal.id}
              onClick={() => choosePet(animal.id)}
            >
              {animal.name}
            </button>
          ))}
        </div>
      ) : null}

      <div className={styles.columns}>
        <div
          role="tabpanel"
          id={`${uid}today-panel`}
          aria-labelledby={`${uid}today-tab`}
          className={styles.panel}
          data-active={view === "today" || undefined}
        >
          <h2 className={styles.columnTitle}>{t.today}</h2>
          <SwapMotion key={`today-${pet}`}>
            <TodayList
              data={data}
              animals={animals}
              shown={shown}
              petName={petName}
              onDone={notify}
              onSheet={setSheet}
              what={what}
            />
          </SwapMotion>
        </div>
        <div
          role="tabpanel"
          id={`${uid}upcoming-panel`}
          aria-labelledby={`${uid}upcoming-tab`}
          className={styles.panel}
          data-active={view === "upcoming" || undefined}
        >
          <h2 className={styles.columnTitle}>{t.upcoming}</h2>
          <SwapMotion key={`upcoming-${pet}`}>
            <UpcomingList days={data.upcoming} animals={animals} shown={shown} petName={petName} />
          </SwapMotion>
          {aside ? <div className={styles.aside}>{aside}</div> : null}
        </div>
      </div>

      <div className={styles.toastArea} aria-live="polite">
        {toast ? (
          <NoticeMotion key={toast.id}>
            <div className={styles.toast}>
              <span>{toast.text}</span>
              {toast.undo ? <UndoButton doseId={toast.undo} onDone={notify} /> : null}
            </div>
          </NoticeMotion>
        ) : null}
      </div>

      <DoseSheet sheet={sheet} what={what} onClose={() => setSheet(null)} onDone={notify} onAlready={setSheet} />
    </div>
  );
}

function UndoButton({ doseId, onDone }: { doseId: string; onDone: (text: string) => void }) {
  const t = getMessages().agenda;
  const [pending, run] = useTransition();
  return (
    <button
      type="button"
      className={styles.undo}
      disabled={pending}
      onClick={() =>
        run(async () => {
          const result = await correctDose({ doseId, status: "pending" });
          onDone(result.ok ? t.toastUndone : "message" in result ? result.message : t.errors.unexpected);
        })
      }
    >
      {t.undo}
    </button>
  );
}

function Avatar({ animal, badge }: { animal: AgendaAnimal | undefined; badge: "pill" | "syringe" }) {
  return (
    <span className={styles.avatar} data-tone={animal ? placeholderTone(animal.id) : 1} aria-hidden="true">
      <Icon name={speciesIcon(animal?.careGroup ?? "")} />
      <span className={styles.badge} data-kind={badge}>
        <Icon name={badge} />
      </span>
    </span>
  );
}

type TodayProps = {
  data: AgendaData;
  animals: Map<string, AgendaAnimal>;
  shown: (animalId: string) => boolean;
  petName: string | undefined;
  onDone: (text: string, undo?: string) => void;
  onSheet: (sheet: Sheet) => void;
  what: (dose: TodayDose) => string;
};

function TodayList({ data, animals, shown, petName, onDone, onSheet, what }: TodayProps) {
  const t = getMessages().agenda;
  const vaccines = data.vaccines.filter((item) => shown(item.animalId));
  const doses = data.doses.filter((item) => shown(item.animalId));
  if (vaccines.length === 0 && doses.length === 0) {
    return <Empty text={petName ? t.emptyFiltered(petName) : t.emptyToday} animals={[...animals.values()]} petName={petName} />;
  }
  return (
    <div className={styles.list}>
      {vaccines.length > 0 ? (
        <section className={styles.group} aria-label={t.allDay}>
          <h3 className={styles.period}>
            <Icon name="calendar" size="sm" />
            {t.allDay}
          </h3>
          <ul role="list" className={`${styles.cards} enterList`}>
            {vaccines.map((item) => {
              const animal = animals.get(item.animalId);
              return (
                <li key={item.id} className={styles.card}>
                  <Avatar animal={animal} badge="syringe" />
                  <span className={styles.cardText}>
                    <b className={styles.cardTitle}>
                      {t.vaccineTitle(item.name)} · {animal?.name}
                    </b>
                    <span className={styles.cardSub}>{t.vaccineToday}</span>
                  </span>
                  <span className={styles.hour}>{t.today}</span>
                  {animal?.canMark ? (
                    <div className={styles.actions}>
                      <Link className={styles.outline} href={`/mis-mascotas/${item.animalId}/registrar/vacuna`}>
                        {t.registerVaccine}
                      </Link>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {PERIODS.map(({ value, icon }) => {
        const list = doses.filter((dose) => dose.period === value);
        if (list.length === 0) return null;
        return (
          <section key={value} className={styles.group} aria-label={t.periods[value]}>
            <h3 className={styles.period}>
              <Icon name={icon} size="sm" />
              {t.periods[value]}
            </h3>
            <ul role="list" className={`${styles.cards} enterList`}>
              {list.map((dose) => (
                <DoseCard
                  key={`${dose.id}-${dose.status}`}
                  dose={dose}
                  animal={animals.get(dose.animalId)}
                  onDone={onDone}
                  onSheet={onSheet}
                  what={what}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function DoseCard({
  dose,
  animal,
  onDone,
  onSheet,
  what,
}: {
  dose: TodayDose;
  animal: AgendaAnimal | undefined;
  onDone: (text: string, undo?: string) => void;
  onSheet: (sheet: Sheet) => void;
  what: (dose: TodayDose) => string;
}) {
  const t = getMessages().agenda;
  const reasons = getMessages().treatments.detail.skipReasons;
  const [pending, run] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const done = dose.status !== "pending";

  const give = () =>
    run(async () => {
      setError(null);
      const result: DoseResult = await markDose({ doseId: dose.id, status: "given" });
      if (result.ok) onDone(t.toastGiven(what(dose)), result.id === dose.id ? dose.id : undefined);
      else if ("already" in result) onSheet({ kind: "already", dose, givenTime: result.already.givenAt });
      else setError(result.message);
    });

  return (
    <li className={styles.card} data-done={done || undefined}>
      <Avatar animal={animal} badge="pill" />
      <span className={styles.cardText}>
        <b className={styles.cardTitle}>
          {dose.medication} · {animal?.name}
        </b>
        <span className={styles.cardSub}>
          {dose.extra ? `${t.extra} · ` : ""}
          {dose.dose}
        </span>
        {dose.late ? <span className={styles.late}>{t.pendingSince(formatTime(dose.time))}</span> : null}
      </span>
      <span className={styles.hour}>{formatTime(dose.time)}</span>
      {done ? (
        <p className={styles.result}>
          <Icon name={dose.status === "given" ? "circleCheck" : "ban"} />
          {dose.status === "given"
            ? t.givenAt(formatTime(dose.givenTime ?? dose.time))
            : t.skipped(dose.skipReason ? reasons[dose.skipReason] : null)}
          {dose.canCorrect ? (
            <button type="button" className={styles.link} onClick={() => onSheet({ kind: "correct", dose })}>
              {t.correct}
            </button>
          ) : null}
        </p>
      ) : dose.canMark ? (
        <div className={styles.actions}>
          <Button size="sm" loading={pending} loadingLabel={t.working} onClick={give}>
            <Icon name="check" />
            {t.given}
          </Button>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => onSheet({ kind: "skip", dose })}>
            {t.skip}
          </Button>
        </div>
      ) : null}
      {error ? (
        <div className={styles.error}>
          <Alert tone="danger" announce="polite" title={error} />
        </div>
      ) : null}
    </li>
  );
}

function UpcomingList({
  days,
  animals,
  shown,
  petName,
}: {
  days: readonly UpcomingDay[];
  animals: Map<string, AgendaAnimal>;
  shown: (animalId: string) => boolean;
  petName: string | undefined;
}) {
  const t = getMessages().agenda;
  const visible = days
    .map((day) => ({
      ...day,
      rows: day.rows.filter((row) => shown(row.animalId)),
      lastOf: day.lastOf.filter((item) => shown(item.animalId)),
    }))
    .filter((day) => day.rows.length > 0);
  if (visible.length === 0)
    return <Empty text={petName ? t.emptyFiltered(petName) : t.emptyUpcoming} animals={[...animals.values()]} petName={petName} />;
  return (
    <div className={`${styles.list} enterList`}>
      {visible.map((day) => (
        <section key={day.date} className={styles.day} aria-labelledby={`day-${day.date}`}>
          <h3 id={`day-${day.date}`} className={styles.dayHead}>
            <b>{day.label}</b>
            <span>
              {[day.detail, ...day.lastOf.map((item) => t.lastDay(item.medication))].filter(Boolean).join(" · ")}
            </span>
          </h3>
          <ul role="list" className={styles.rows}>
            {day.rows.map((row) => {
              const animal = animals.get(row.animalId);
              return (
                <li key={row.key} className={styles.row}>
                  <span className={styles.rowDot} data-kind={row.kind} aria-hidden="true">
                    <Icon name={row.kind === "dose" ? "pill" : "syringe"} size="sm" />
                  </span>
                  <span className={styles.rowName}>
                    {row.kind === "dose" ? row.medication : t.vaccineTitle(row.name)} · {animal?.name}
                  </span>
                  <span className={styles.rowTimes}>
                    {row.kind === "dose" ? row.times.map(formatTime).join(" · ") : t.indicated}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Vacío que ayuda: dice qué hacer y ofrece «Registrar» (eligiendo la mascota si hay varias). */
function Empty({ text, animals, petName }: { text: string; animals: readonly AgendaAnimal[]; petName?: string }) {
  const t = getMessages().agenda;
  const tutorOf = animals.filter((animal) => animal.canMark);
  const pet = petName ? tutorOf.find((animal) => animal.name === petName) : undefined;
  return (
    <div className={`${styles.empty} enter`}>
      <p className={styles.emptyTitle}>{text}</p>
      <p className={styles.emptyText}>{animals.length > 0 ? t.emptyHint : t.noPetsHint}</p>
      {animals.length === 0 ? (
        <div className={styles.emptyAction}>
          <ButtonLink href="/mis-mascotas/nueva" block="mobile">
            <Icon name="plus" />
            {t.addPet}
          </ButtonLink>
        </div>
      ) : tutorOf.length > 0 ? (
        <div className={styles.emptyAction}>
          {pet ? <RegisterMenu animalId={pet.id} block="mobile" /> : <RegisterMenu animals={tutorOf} block="mobile" />}
        </div>
      ) : null}
    </div>
  );
}

/** Hojas «Omitir» y «Corregir», y la ventana «ya registrada». Un solo `<dialog>` modal. */
function DoseSheet({
  sheet,
  what,
  onClose,
  onDone,
  onAlready,
}: {
  sheet: Sheet;
  what: (dose: TodayDose) => string;
  onClose: () => void;
  onDone: (text: string, undo?: string) => void;
  onAlready: (sheet: Sheet) => void;
}) {
  const t = getMessages().agenda;
  const reasonsText = getMessages().treatments.detail.skipReasons;
  const uid = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, run] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"given" | "skipped" | "pending">("given");
  const [seen, setSeen] = useState<Sheet>(null);

  // Hoja nueva: el estado se fija ANTES de pintar, para que los radios nazcan con él.
  if (sheet !== seen) {
    setSeen(sheet);
    setError(null);
    if (sheet) setStatus(sheet.dose.status === "skipped" ? "skipped" : "given");
  }

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (sheet && !dialog.open) dialog.showModal();
    else if (!sheet && dialog.open) dialog.close();
  }, [sheet]);

  const submit = (formData: FormData) => {
    if (!sheet) return;
    const dose = sheet.dose;
    const reason = String(formData.get("reason") ?? "") || null;
    const note = String(formData.get("note") ?? "");
    run(async () => {
      setError(null);
      let result: DoseResult;
      let text: string;
      let undo: string | undefined;
      if (sheet.kind === "skip") {
        result = await markDose({ doseId: dose.id, status: "skipped", skipReason: reason, note });
        text = t.toastSkipped(what(dose));
        undo = dose.id;
      } else if (sheet.kind === "already") {
        result = await markDose({ doseId: dose.id, status: "given", extra: true });
        text = t.toastExtra;
      } else {
        const choice = String(formData.get("status") ?? "given") as "given" | "skipped" | "pending";
        result = await correctDose({
          doseId: dose.id,
          status: choice,
          date: dose.date,
          time: String(formData.get("time") ?? ""),
          timeZone: dose.timeZone,
          skipReason: reason,
          note,
        });
        text = choice === "pending" ? t.toastUndone : t.toastCorrected;
      }
      if (result.ok) {
        onClose();
        onDone(text, undo);
      } else if ("already" in result) onAlready({ kind: "already", dose, givenTime: result.already.givenAt });
      else setError(result.message);
    });
  };

  const dose = sheet?.dose;
  const kind = sheet?.kind;
  const title =
    kind === "skip" && dose
      ? t.skipSheet.title(formatTime(dose.time))
      : kind === "correct" && dose
        ? t.correctSheet.title(formatTime(dose.time))
        : t.already.title;
  const reasonGroup = (
    <RadioGroup
      id={`${uid}reason`}
      name="reason"
      legend={
        <>
          {t.skipSheet.reason} <span className={styles.optional}>{getMessages().treatments.optional}</span>
        </>
      }
      appearance="chips"
      orientation="horizontal"
      options={REASONS.map((value) => ({ value, label: reasonsText[value].charAt(0).toUpperCase() + reasonsText[value].slice(1) }))}
      defaultValue={dose?.skipReason ?? undefined}
    />
  );

  return (
    <dialog
      ref={ref}
      className={kind === "already" ? styles.dialog : styles.sheet}
      role={kind === "already" ? "alertdialog" : undefined}
      aria-labelledby={`${uid}title`}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      {dose ? (
        <form key={`${dose.id}-${kind}`} action={submit} className={styles.sheetContent} noValidate>
          {kind !== "already" ? <span className={styles.grab} aria-hidden="true" /> : null}
          <h2 id={`${uid}title`} className={styles.sheetTitle}>
            {title}
          </h2>
          {kind === "skip" ? (
            <>
              <p className={styles.sheetText}>{t.skipSheet.text(what(dose))}</p>
              {reasonGroup}
              <FormField id={`${uid}note`} label={<>{t.skipSheet.note} <span className={styles.optional}>{getMessages().treatments.optional}</span></>}>
                {(control) => <Input {...control} name="note" maxLength={500} autoComplete="off" placeholder={t.skipSheet.notePlaceholder} />}
              </FormField>
            </>
          ) : kind === "correct" ? (
            <>
              <p className={styles.sheetText}>{what(dose)}</p>
              <RadioGroup
                id={`${uid}status`}
                name="status"
                legend={t.correctSheet.what}
                options={
                  dose.extra
                    ? [{ value: "given", label: t.correctSheet.given }]
                    : [
                        { value: "given", label: t.correctSheet.given },
                        { value: "skipped", label: t.correctSheet.skipped },
                        { value: "pending", label: t.correctSheet.pending },
                      ]
                }
                defaultValue={status}
                onValueChange={(value) => setStatus(value as typeof status)}
              />
              {status === "given" ? (
                <FormField id={`${uid}time`} label={t.correctSheet.time}>
                  {(control) => (
                    <Select {...control} name="time" options={TIME_OPTIONS} defaultValue={roundTo5(dose.givenTime ?? dose.time)} />
                  )}
                </FormField>
              ) : status === "skipped" ? (
                reasonGroup
              ) : null}
              <p className={styles.sheetHint}>{t.correctSheet.history}</p>
            </>
          ) : (
            <p className={styles.sheetText}>
              {t.already.text(
                `${what(dose)}, ${formatTime(dose.time)}`,
                sheet?.givenTime ? t.givenAt(formatTime(localTime(sheet.givenTime, dose.timeZone))).toLowerCase() : t.skipped(null).toLowerCase(),
              )}
            </p>
          )}
          {error ? <Alert tone="danger" announce="polite" title={error} /> : null}
          <div className={styles.sheetButtons}>
            {kind === "already" ? (
              <>
                <Button block onClick={() => ref.current?.close()}>
                  {t.already.keep}
                </Button>
                <Button block variant="secondary" type="submit" loading={pending} loadingLabel={t.working}>
                  {t.already.extra}
                </Button>
              </>
            ) : (
              <>
                <Button block type="submit" loading={pending} loadingLabel={t.working}>
                  {kind === "skip" ? t.skipSheet.confirm : t.correctSheet.confirm}
                </Button>
                <Button block variant="ghost" onClick={() => ref.current?.close()}>
                  {getMessages().ui.cancel}
                </Button>
              </>
            )}
          </div>
        </form>
      ) : null}
    </dialog>
  );
}

const roundTo5 = (time: string) => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const minutes = Math.min(h * 60 + Math.round(m / 5) * 5, 23 * 60 + 55);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

const localTime = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(instant));
