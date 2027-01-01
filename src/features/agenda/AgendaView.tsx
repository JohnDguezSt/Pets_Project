"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, startTransition, useEffect, useRef, useState, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { castOf } from "@/features/characters/cast";
import { NextCard } from "@/features/home/NextUp";
import { RegisterButton } from "@/features/register/RegisterActions";
import type { Chore } from "@/features/routines/chores";
import { TodayChores } from "@/features/routines/TodayChores";
import { formatDayLong, formatDayMonth, formatDayMonthShort, formatDayShort, formatTime } from "@/features/treatments/format";
import { addDays } from "@/features/treatments/schemas";
import { CareSpot } from "@/features/health/CareArt";
import { getMessages } from "@/i18n";
import { DayArc } from "./DayArc";
import { nextNow } from "./next-now";
import { AHEAD_DAYS, isLate, isPassedVisit, kindName, type Reminder, reminderMeta, type RemindersData } from "./reminders";
import { markableFrom, reminderIcons, useReminderMenu, vaccineHref } from "./useReminderMenu";
import styles from "./AgendaView.module.css";

type State = Reminder["state"];
type Kind = "all" | Reminder["kind"] | "routine";
type Group = { key: string; title: string; items: Reminder[]; chores?: Chore[] };
type Menu = ReturnType<typeof useReminderMenu>;

const STATES: readonly State[] = ["pending", "done", "archived"];
const KINDS: readonly Kind[] = ["all", "dose", "vaccine", "parasite", "visit", "routine"];

const capital = (text: string) => text.charAt(0).toLocaleUpperCase("es-MX") + text.slice(1);
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es-MX");

/** «Tus veterinarios»: bajo los filtros en computadora; al final de la lista en lo demás. */
function VetsLink({ wide = false }: { wide?: boolean }) {
  return (
    <Link href="/veterinarios" className={styles.vets} data-wide={wide || undefined}>
      <span className={`${styles.art} grain`} aria-hidden="true">
        <Icon name="stethoscope" />
      </span>
      <span>{getMessages().vets.title}</span>
      <Icon name="chevronRight" />
    </Link>
  );
}

/** La hora a la que toca o a la que se hizo; null si no tiene. */
function timeOf(item: Reminder): string | null {
  if (item.kind === "vaccine" || item.kind === "parasite") return null;
  if (item.kind === "visit") return item.visit.time;
  return item.state === "done" ? (item.view.givenTime ?? item.view.time) : (item.snoozed?.time ?? item.times[0] ?? null);
}

/**
 * Agenda (maqueta aprobada el 28 dic 2026): el arco del día y «lo que sigue»;
 * los días, con lo que toca en cada uno; buscar y filtrar; y cada cuidado en su
 * contenedor, por grupos; las rutinas de hoy, en su fila de dibujos. La mascota elegida queda en la dirección
 * (`?mascota=`). `rest` va en lugar de «lo que sigue» cuando ya no hay nada hoy.
 */
export function AgendaView({ data, chores, initialPet, rest }: { data: RemindersData; chores: readonly Chore[]; initialPet: string; rest: ReactNode }) {
  const t = getMessages().agenda;
  const menu = useReminderMenu(data);
  const [state, setState] = useState<State>("pending");
  const [pet, setPet] = useState(initialPet);
  const [kind, setKind] = useState<Kind>("all");
  const [day, setDay] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const pending = data.reminders.filter((item) => item.state === "pending");
  const listed = pending.filter((item) => !item.repeat);
  const next = nextNow(data.reminders);

  const choosePet = (value: string) => {
    startTransition(() => setPet(value));
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("mascota");
    else url.searchParams.set("mascota", value);
    window.history.replaceState(null, "", url);
  };
  const chooseDay = (value: string) =>
    startTransition(() => {
      setDay(day === value ? null : value);
      setState("pending");
    });
  const chooseState = (value: State) =>
    startTransition(() => {
      setState(value);
      setDay(null);
    });
  const showAll = () => {
    choosePet("all");
    startTransition(() => {
      setKind("all");
      setDay(null);
    });
  };

  const words = plain(query.trim());
  const narrowed = pet !== "all" || kind !== "all";
  // «Lo que sigue» ya está arriba; si se busca o se filtra, también cuenta como resultado.
  const source =
    state !== "pending"
      ? data.reminders.filter((item) => item.state === state).reverse()
      : day
        ? pending.filter((item) => item.day === day)
        : words || narrowed
          ? listed
          : listed.filter((item) => item !== next);
  const filtered = source.filter((item) => (pet === "all" || item.animalId === pet) && (kind === "all" || item.kind === kind));
  const found = words ? filtered.filter((item) => plain(`${item.title} ${menu.petName(item.animalId)}`).includes(words)) : filtered;
  const group = (key: string, title: string, belongs: (item: Reminder) => boolean = () => true): Group => ({ key, title, items: found.filter(belongs) });
  /** Las rutinas y comidas de hoy, aparte de lo médico. */
  const routines: Group = {
    ...group("routines", t.groups.routines, () => false),
    chores: chores.filter((item) => (pet === "all" || item.animalIds.includes(pet)) && (kind === "all" || kind === "routine") && (!words || plain(`${item.title} ${item.pets}`).includes(words))),
  };
  /** Dos columnas en pantallas anchas: lo de ahora y lo de después. */
  const stacks = (
    state === "archived"
      ? [[group("archived", t.states.archived)]]
      : state === "done"
        ? [
            [group("today", t.groups.today, (item) => item.days === 0), group("yesterday", t.groups.yesterday, (item) => item.days === -1)],
            [group("before", t.groups.before, (item) => item.days < -1)],
          ]
        : day
          ? [[group("day", capital(formatDayLong(day))), ...(day === data.today ? [routines] : [])]]
          : [
              [
                group("late", t.groups.late, isLate),
                group("passed", t.groups.passed, isPassedVisit),
                group("today", t.groups.today, (item) => item.days === 0),
                routines,
              ],
              [group("week", t.groups.week, (item) => item.days > 0 && item.days <= 7), group("later", t.groups.later, (item) => item.days > 7)],
            ]
  )
    .map((stack) => stack.filter((entry) => entry.items.length > 0 || entry.chores?.length))
    .filter((stack) => stack.length > 0);

  const today = data.reminders.filter((item) => item.days === 0 && !item.repeat);
  const marks = today.flatMap((item) => {
    const time = item.state === "archived" ? null : timeOf(item);
    return time ? [{ time, next: item === next }] : [];
  });

  // El de «lo que sigue»; sin nada para hoy, se turnan.
  const character = next
    ? (data.animals.find((animal) => animal.id === next.animalId)?.character ?? null)
    : (castOf(data.animals, data.today)[0]?.character ?? null);

  return (
    <div className={styles.agenda}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t.title}</h1>
        <p>
          {t.summary(
            listed.filter(isLate).length,
            today.filter((item) => item.state === "pending").length,
            today.some((item) => item.state === "done"),
          )}
        </p>
      </header>

      <div className={styles.now}>
        <div className={styles.scene}>
          <DayArc marks={marks} character={character} />
        </div>
        <div className={styles.next}>{next ? <NextCard key={next.key} item={next} data={data} menu={menu} photo={!character} /> : rest}</div>
      </div>

      <Days data={data} pending={pending} day={day} rest={state === "pending"} onDay={chooseDay} />

      <div role="group" aria-label={t.stateLabel} className={styles.states} data-state={state}>
        {STATES.map((value) => (
          <button key={value} type="button" className={styles.state} aria-pressed={state === value} onClick={() => chooseState(value)}>
            {t.states[value]}
          </button>
        ))}
      </div>

      <Filters data={data} pet={pet} onPet={choosePet} kind={kind} onKind={(value) => startTransition(() => setKind(value))} query={query} onQuery={setQuery} />

      <div className={styles.results} data-stacks={stacks.length}>
        {stacks.length > 0 ? (
          stacks.map((stack) => (
            <div key={stack[0]!.key} className={styles.stack}>
              {stack.map(({ key, title, items, chores }) => (
                <ViewTransition key={key} enter="rowIn" exit="rowOut" default="none">
                  <section className={styles.group} aria-label={title}>
                    {chores ? (
                      <>
                        <h2 className={styles.groupTitle}>{title}</h2>
                        <TodayChores chores={chores} />
                      </>
                    ) : (
                      <>
                        <h2 className={styles.groupTitle}>
                          {title} <span className={styles.count}>{items.length}</span>
                          <span className="visuallyHidden"> {t.records(items.length)}</span>
                        </h2>
                        <ul role="list" className={styles.rows}>
                          {items.map((item) => (
                            <ViewTransition key={item.key} enter="rowIn" exit="rowOut" default="none">
                              <Row item={item} data={data} menu={menu} ofDay={day !== null} />
                            </ViewTransition>
                          ))}
                        </ul>
                      </>
                    )}
                  </section>
                </ViewTransition>
              ))}
            </div>
          ))
        ) : words && filtered.length > 0 ? (
          <p role="status" className={styles.notFound}>
            {t.notFound}
          </p>
        ) : state === "pending" && !day && !narrowed ? null : (
          <Empty data={data} state={state} day={day} pet={pet} onShowAll={showAll} onPending={() => chooseState("pending")} />
        )}
        <VetsLink />
      </div>
      {menu.element}
    </div>
  );
}

/** La tira de días: hoy en tono suave y el elegido con su pico, que se desliza. */
function Days({
  data,
  pending,
  day,
  rest,
  onDay,
}: {
  data: RemindersData;
  pending: readonly Reminder[];
  day: string | null;
  /** Se ven los pendientes: sin un día elegido, la marca espera en hoy. */
  rest: boolean;
  onDay: (day: string) => void;
}) {
  const t = getMessages().agenda;
  const dates = Array.from({ length: AHEAD_DAYS }, (_, index) => addDays(data.today, index));
  // Sin un día elegido, la marca espera en hoy.
  const chosen = day ? dates.indexOf(day) : rest ? 0 : -1;
  // Al quitar la elección, el tono se desvanece donde estaba.
  const [at, setAt] = useState(0);
  if (chosen >= 0 && chosen !== at) setAt(chosen);
  return (
    <div role="group" aria-label={t.chooseDay} className={styles.days}>
      <div className={styles.strip} style={{ "--at": at } as CSSProperties} data-chosen={chosen >= 0 || undefined}>
        {dates.map((date, index) => {
          const count = pending.filter((item) => item.day === date).length;
          return (
            <button
              key={date}
              type="button"
              className={styles.day}
              aria-pressed={day === date}
              data-marked={index === chosen || undefined}
              onClick={() => onDay(date)}
            >
              <span>{index === 0 ? t.today : formatDayShort(date).split(" ")[0]}</span> <b>{Number(date.slice(8))}</b>
              {/* «sáb 26 de diciembre, 2 cuidados» */}
              <span className="visuallyHidden">{t.dayRest(formatDayMonth(date).replace(/^\d+/, ""), count)}</span>
              <span className={styles.marks} aria-hidden="true">
                {Array.from({ length: Math.min(3, count) }, (_, mark) => (
                  <i key={mark} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Buscar y filtrar. En pantallas anchas todo está a la vista; en celular, la
 * lupa y los filtros abren su renglón y las mascotas se deslizan.
 */
function Filters({
  data,
  pet,
  onPet,
  kind,
  onKind,
  query,
  onQuery,
}: {
  data: RemindersData;
  pet: string;
  onPet: (pet: string) => void;
  kind: Kind;
  onKind: (kind: Kind) => void;
  query: string;
  onQuery: (query: string) => void;
}) {
  const t = getMessages().agenda;
  const [open, setOpen] = useState<"search" | "types" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open === "search") input.current?.focus();
  }, [open]);
  const toggle = (what: "search" | "types") => {
    // Al cerrar la búsqueda no puede quedar un filtro que ya no se ve.
    if (open === "search") onQuery("");
    setOpen(open === what ? null : what);
  };
  return (
    <div className={styles.filters}>
      <div className={styles.quick}>
        <button type="button" className={styles.tool} aria-label={t.search} aria-expanded={open === "search"} onClick={() => toggle("search")}>
          <Icon name="search" />
        </button>
        <button
          type="button"
          className={styles.tool}
          aria-label={t.filterType}
          aria-expanded={open === "types"}
          data-active={kind !== "all" || undefined}
          onClick={() => toggle("types")}
        >
          <Icon name="faders" />
        </button>
        {data.animals.length > 1 ? (
          <div className={styles.pets}>
            <h2 className={styles.filterTitle}>{t.pet}</h2>
            <div role="group" aria-label={t.filterLabel} className={styles.chips}>
              <button type="button" className={styles.chip} data-face aria-pressed={pet === "all"} onClick={() => onPet("all")}>
                <span className={styles.face} data-all aria-hidden="true">
                  <Icon name="pawPrint" />
                </span>
                {t.all}
              </button>
              {data.animals.map((animal) => (
                <button key={animal.id} type="button" className={styles.chip} data-face aria-pressed={pet === animal.id} onClick={() => onPet(animal.id)}>
                  <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.face} />
                  <span className={styles.chipName}>{animal.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <div className={styles.searchDrawer} data-open={open === "search" || undefined}>
        <div className={styles.drawerInner}>
          <div className={styles.search}>
            <Icon name="search" />
            <input
              ref={input}
              type="search"
              className={styles.searchInput}
              value={query}
              placeholder={t.search}
              aria-label={t.search}
              onChange={(event) => onQuery(event.currentTarget.value)}
            />
            {query ? (
              <button type="button" className={styles.clear} aria-label={t.clearSearch} onClick={() => onQuery("")}>
                <Icon name="x" size="sm" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <div className={styles.typesDrawer} data-open={open === "types" || undefined}>
        <div className={styles.drawerInner}>
          <h2 className={styles.filterTitle}>{t.type}</h2>
          <div role="group" aria-label={t.type} className={styles.chips}>
            {KINDS.map((value) => (
              <button key={value} type="button" className={styles.chip} aria-pressed={kind === value} onClick={() => onKind(value)}>
                {t.types[value]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <VetsLink wide />
    </div>
  );
}

/** Lo que va en negrita a la derecha: la hora si es del día que se ve; si no, cuánto falta. */
function whenText(item: Reminder, ofDay: boolean): string | null {
  if (item.state === "done") return item.kind === "dose" ? formatTime(item.view.time) : formatDayMonthShort(item.date);
  if (item.snoozed || item.days < 0) return null;
  const time = timeOf(item);
  // Varias tomas en el día: sus horas van abajo.
  if (item.kind === "dose" && ofDay && item.times.length > 1) return null;
  if (ofDay || item.days === 0) return time ? formatTime(time) : null;
  return item.days === 1 ? getMessages().agenda.chip.tomorrow : getMessages().home.after.inDays(item.days);
}

/** Lo que necesita atención, con sus palabras: el punto del acento es solo de lo que ya es hora. */
function noteOf(item: Reminder, today: string): { text: string; due: boolean } | null {
  const { chip } = getMessages().agenda;
  if (item.state !== "pending") return null;
  if (item.snoozed) return { text: chip.snoozed(item.snoozed.date === today ? formatTime(item.snoozed.time) : formatDayMonth(item.snoozed.date)), due: false };
  if (isPassedVisit(item)) return { text: chip.passed, due: false };
  if (item.days < 0) return { text: chip.late(-item.days), due: true };
  return item.kind === "dose" && item.late ? { text: chip.now, due: true } : null;
}

/** Quién y qué; lo que ya dice la derecha no se repite. */
function metaOf(item: Reminder, pet: string, today: string, ofDay: boolean): string {
  if (item.state === "done") return [item.kind === "vaccine" ? null : kindName(item), pet, resultOf(item)].filter(Boolean).join(" · ");
  const sameDay = ofDay || item.days === 0;
  if (item.kind === "dose" && sameDay && !item.snoozed)
    return [kindName(item), pet, item.dose, item.times.length > 1 ? item.times.map(formatTime).join(", ") : null].filter(Boolean).join(" · ");
  if (item.kind === "visit" && sameDay) return [kindName(item), pet, item.visit.veterinarian].filter(Boolean).join(" · ");
  return reminderMeta(item, pet, today);
}

/** Qué pasó con lo ya hecho. */
function resultOf(item: Reminder): string | null {
  const t = getMessages().agenda;
  if (item.kind === "vaccine") return t.vaccineApplied;
  if (item.kind === "visit" || item.kind === "parasite") return null;
  const { status, givenTime, time, skipReason, extra } = item.view;
  const reasons = getMessages().treatments.detail.skipReasons;
  const result = status === "given" ? t.givenAt(formatTime(givenTime ?? time)) : t.skipped(skipReason ? reasons[skipReason] : null);
  return extra ? `${t.extra} · ${result}` : result;
}

/** Un cuidado: al tocarlo salen sus opciones; a la derecha, marcarlo. */
function Row({ item, data, menu, ofDay }: { item: Reminder; data: RemindersData; menu: Menu; ofDay: boolean }) {
  const t = getMessages().agenda;
  const when = whenText(item, ofDay);
  const note = noteOf(item, data.today);
  const check = checkOf(item, menu);
  return (
    <li className={styles.row} data-leaving={menu.isLeaving(item.key) || undefined} data-open={menu.openKey === item.key || undefined}>
      <button
        type="button"
        className={styles.what}
        aria-haspopup="dialog"
        aria-expanded={menu.openKey === item.key}
        onClick={(event) => menu.openMenu(item, event.currentTarget)}
      >
        <span className={`${styles.art} grain`} aria-hidden="true">
          <Icon name={reminderIcons[item.kind]} />
        </span>
        <span className={styles.text}>
          <span className={styles.name}>
            {item.title}
            {item.read || item.state !== "pending" ? null : (
              <span className={styles.unread}>
                <span className="visuallyHidden"> ({t.unread})</span>
              </span>
            )}
          </span>{" "}
          {metaOf(item, menu.petName(item.animalId), data.today, ofDay)}
          {note ? (
            <>
              {" "}
              <span className={styles.note} data-due={note.due || undefined}>
                {note.text}
              </span>
            </>
          ) : null}
        </span>{" "}
        {when ? <span className={styles.when}>{when}</span> : null}
        {check ? null : <Icon name="chevronRight" className={styles.chevron} />}
      </button>
      {check}
    </li>
  );
}

/** Marcar y desmarcar sin abrir las opciones. Una vacuna se marca registrando su aplicación. */
function checkOf(item: Reminder, menu: Menu): ReactNode {
  const t = getMessages().agenda;
  if (item.kind === "visit" || !item.tutor || item.state === "archived") return null;
  if (item.kind === "vaccine")
    return item.state === "pending" ? (
      <Link href={vaccineHref(item)} className={styles.check} aria-label={`${t.menu.vaccineGiven}: ${item.title}`}>
        <Icon name="check" />
      </Link>
    ) : null;
  if (item.kind === "parasite")
    // Antes de su día se marca desde sus opciones, para no hacerlo sin querer.
    return item.state === "pending" && item.days <= 0 ? (
      <button type="button" className={styles.check} aria-pressed={false} aria-label={t.markDone(item.title)} onClick={() => menu.give(item)}>
        <Icon name="check" />
      </button>
    ) : null;
  if (item.state === "done")
    return item.view.status === "given" && item.view.canCorrect && !item.view.extra ? (
      <button type="button" className={styles.check} aria-pressed aria-label={t.unmarkDone(item.title)} onClick={() => menu.reopen(item)}>
        <Icon name="check" />
      </button>
    ) : null;
  // La toma de otro día todavía no se puede marcar.
  if (item.days > 0) return null;
  const ready = item.view.canMark;
  return (
    <button
      type="button"
      className={styles.check}
      aria-pressed={false}
      aria-disabled={!ready || undefined}
      aria-label={ready ? t.markDone(item.title) : markableFrom(item)}
      onClick={() => (ready ? menu.mark(item) : undefined)}
    >
      <Icon name="check" />
    </button>
  );
}

/** Vacío que ayuda: dice qué hacer y ofrece la acción. Sin nada pendiente, eso ya lo dice «lo que sigue». */
function Empty({
  data,
  state,
  day,
  pet,
  onShowAll,
  onPending,
}: {
  data: RemindersData;
  state: State;
  day: string | null;
  pet: string;
  onShowAll: () => void;
  onPending: () => void;
}) {
  const t = getMessages().agenda;
  const tutorOf = data.animals.filter((animal) => animal.canMark && (pet === "all" || animal.id === pet));
  const [title, text] =
    state === "done"
      ? [t.empty.done, t.empty.doneText]
      : state === "archived"
        ? [t.empty.archived, t.empty.archivedText]
        : day
          ? [t.empty.day(formatDayMonth(day)), t.empty.dayText]
          : [t.empty.filtered, t.empty.filteredText];
  return (
    <div className={`${styles.empty} enter`} key={`${state}-${day}`}>
      <CareSpot kind="visit" />
      <p className={styles.emptyTitle}>{title}</p>
      <p>{text}</p>
      <div className={styles.emptyActions}>
        {state !== "pending" ? (
          <Button block variant="neutral" onClick={onPending}>
            {t.empty.seePending}
          </Button>
        ) : (
          <>
            {tutorOf.length > 0 ? <RegisterButton look="neutral" animals={tutorOf} /> : null}
            <Button block variant="ghost" onClick={onShowAll}>
              {t.empty.showAll}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
