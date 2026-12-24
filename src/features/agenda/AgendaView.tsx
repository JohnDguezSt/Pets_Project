"use client";

import Link from "next/link";
import { type KeyboardEvent, type ReactNode, startTransition, useId, useRef, useState, useTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, SwapMotion, ToastArea, useToast } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import { placeholderTone, speciesIcon } from "@/features/animals/species-icon";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { type DoseResult, markDose } from "./actions";
import type { AgendaAnimal, AgendaData, Period, TodayDose, UpcomingDay } from "./model";
import { DoseSheet, type Sheet, UndoButton } from "./DoseSheet";
import styles from "./Agenda.module.css";

type View = "today" | "upcoming";
const PERIODS: readonly { value: Period; icon: IconName }[] = [
  { value: "morning", icon: "sun" },
  { value: "afternoon", icon: "sunset" },
  { value: "night", icon: "moon" },
];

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
  const { toast, notify: show } = useToast();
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

  const notify = (text: string, undo?: string) =>
    show(
      <>
        <span>{text}</span>
        {undo ? <UndoButton doseId={undo} onDone={notify} /> : null}
      </>,
    );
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

      <ToastArea toast={toast} />

      <DoseSheet sheet={sheet} what={what} onClose={() => setSheet(null)} onDone={notify} onSheet={setSheet} />
    </div>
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
