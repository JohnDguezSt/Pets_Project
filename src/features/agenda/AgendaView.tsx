"use client";

import Link from "next/link";
import { type ReactNode, startTransition, useId, useState, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Carved, CarvedBlob } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { RegisterMenu } from "@/features/health/RegisterMenu";
import { formatDayLong, formatDayMonth, formatDayShort, formatTime } from "@/features/treatments/format";
import { addDays } from "@/features/treatments/schemas";
import { getMessages } from "@/i18n";
import type { AgendaAnimal } from "./model";
import { AHEAD_DAYS, isLate, isPassedVisit, type Reminder, reminderMeta, type RemindersData } from "./reminders";
import { detailHref, DueChip, markableFrom, useReminderMenu, vaccineHref } from "./useReminderMenu";
import styles from "./AgendaView.module.css";

type State = Reminder["state"];
type Kind = "all" | Reminder["kind"];
type GroupKey = "late" | "passed" | "today" | "week" | "later" | "only";
type Group = { key: GroupKey; title: string; items: Reminder[] };
type Menu = ReturnType<typeof useReminderMenu>;

const STATES: readonly State[] = ["pending", "done", "archived"];
const KINDS: readonly Kind[] = ["all", "dose", "vaccine", "visit"];
/** Con más recordatorios que esto, «Más adelante» empieza plegado. */
const FOLD_FROM = 8;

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
      <span className={styles.vetsIcon} aria-hidden="true">
        <Icon name="stethoscope" />
      </span>
      <span>{getMessages().vets.title}</span>
      <Icon name="chevronRight" size="sm" />
    </Link>
  );
}

/**
 * Agenda (maqueta aprobada el 25 dic 2026): los recordatorios de todas las
 * mascotas. Arriba, los días con lo que toca en cada uno; al lado, buscar y
 * filtrar; y la lista en grupos apilados que se pliegan. La mascota elegida
 * queda en la dirección (`?mascota=`).
 */
export function AgendaView({ data, initialPet }: { data: RemindersData; initialPet: string }) {
  const t = getMessages().agenda;
  const uid = useId();
  const menu = useReminderMenu(data);
  const [state, setState] = useState<State>("pending");
  const [pet, setPet] = useState(initialPet);
  const [kind, setKind] = useState<Kind>("all");
  const [day, setDay] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const pending = data.reminders.filter((item) => item.state === "pending");
  const listed = pending.filter((item) => !item.repeat);
  const [folded, setFolded] = useState<ReadonlySet<GroupKey>>(() => new Set(listed.length > FOLD_FROM ? ["later"] : []));

  const choosePet = (next: string) => {
    startTransition(() => setPet(next));
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("mascota");
    else url.searchParams.set("mascota", next);
    window.history.replaceState(null, "", url);
  };
  const chooseDay = (next: string) =>
    startTransition(() => {
      setDay(day === next ? null : next);
      setState("pending");
    });
  const chooseState = (next: State) =>
    startTransition(() => {
      setState(next);
      setDay(null);
    });
  const showAll = () => {
    choosePet("all");
    startTransition(() => {
      setKind("all");
      setDay(null);
    });
  };
  const toggle = (key: GroupKey) =>
    setFolded((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const words = plain(query.trim());
  const source = state !== "pending" ? data.reminders.filter((item) => item.state === state).reverse() : day ? pending.filter((item) => item.day === day) : listed;
  const filtered = source.filter((item) => (pet === "all" || item.animalId === pet) && (kind === "all" || item.kind === kind));
  const found = words ? filtered.filter((item) => plain(`${item.title} ${menu.petName(item.animalId)}`).includes(words)) : filtered;
  const groups: Group[] = (
    state !== "pending"
      ? [{ key: "only" as const, title: t.states[state], items: found }]
      : day
        ? [{ key: "today" as const, title: capital(formatDayLong(day)), items: found }]
        : [
            { key: "late" as const, title: t.groups.late, items: found.filter(isLate) },
            { key: "passed" as const, title: t.groups.passed, items: found.filter(isPassedVisit) },
            { key: "today" as const, title: t.groups.today, items: found.filter((item) => item.days === 0) },
            { key: "week" as const, title: t.groups.week, items: found.filter((item) => item.days > 0 && item.days <= 7) },
            { key: "later" as const, title: t.groups.later, items: found.filter((item) => item.days > 7) },
          ]
  ).filter((group) => group.items.length > 0);

  return (
    <div className={styles.agenda}>
      <Band data={data} listed={listed} pending={pending} day={day} onDay={chooseDay} />

      <div className={styles.filters}>
        <div className={styles.search}>
          <Icon name="search" />
          <input
            type="search"
            className={styles.searchInput}
            value={query}
            placeholder={t.search}
            aria-label={t.search}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {query ? (
            <button type="button" className={styles.clear} aria-label={t.clearSearch} onClick={() => setQuery("")}>
              <Icon name="x" size="sm" />
            </button>
          ) : null}
        </div>
        {data.animals.length > 1 ? (
          <>
            <h2 className={styles.filterTitle}>{t.pet}</h2>
            <div role="group" aria-label={t.filterLabel} className={styles.choices} data-pets>
              <button type="button" className={styles.choice} aria-pressed={pet === "all"} onClick={() => choosePet("all")}>
                <span className={`${styles.face} ${styles.faceAll}`} aria-hidden="true">
                  <Icon name="pawPrintFill" />
                </span>
                {t.all}
              </button>
              {data.animals.map((animal) => (
                <button key={animal.id} type="button" className={styles.choice} aria-pressed={pet === animal.id} onClick={() => choosePet(animal.id)}>
                  <Face animal={animal} />
                  <span className={styles.choiceName}>{animal.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : null}
        <h2 className={styles.filterTitle}>{t.type}</h2>
        <div role="group" aria-label={t.type} className={styles.choices}>
          {KINDS.map((value) => (
            <button key={value} type="button" className={styles.choice} aria-pressed={kind === value} onClick={() => startTransition(() => setKind(value))}>
              {t.types[value]}
            </button>
          ))}
        </div>
        <VetsLink wide />
      </div>

      <div className={styles.results}>
        <div role="group" aria-label={t.stateLabel} className={styles.states} data-state={state}>
          {STATES.map((value) => (
            <button key={value} type="button" className={styles.state} aria-pressed={state === value} onClick={() => chooseState(value)}>
              {t.states[value]}
            </button>
          ))}
        </div>
        {groups.length > 0 ? (
          <div className={styles.pile}>
            {groups.map((group) => {
              const shut = folded.has(group.key) && !words;
              const bodyId = `${uid}${group.key}`;
              return (
                <ViewTransition key={group.key} enter="rowIn" exit="rowOut" default="none">
                  <section className={styles.group} data-tone={group.key} data-shut={shut || undefined} aria-label={group.title}>
                    <h2>
                      <button
                        type="button"
                        className={styles.groupHead}
                        aria-expanded={!shut}
                        aria-controls={bodyId}
                        onClick={() => toggle(group.key)}
                      >
                        <span className={styles.groupTitle}>{group.title}</span>{" "}
                        <span className={styles.count}>{group.items.length}</span>
                        <span className="visuallyHidden"> {t.records(group.items.length)}</span>
                        <Icon name="chevronRight" className={styles.caret} />
                      </button>
                    </h2>
                    <div id={bodyId} className={styles.groupBody}>
                      <ul role="list" className={styles.rows}>
                        {group.items.map((item) => (
                          <ViewTransition key={item.key} enter="rowIn" exit="rowOut" default="none">
                            <Row item={item} data={data} menu={menu} />
                          </ViewTransition>
                        ))}
                      </ul>
                    </div>
                  </section>
                </ViewTransition>
              );
            })}
          </div>
        ) : words && filtered.length > 0 ? (
          <p role="status" className={styles.notFound}>
            {t.notFound}
          </p>
        ) : (
          <Empty
            data={data}
            state={state}
            day={day}
            filtered={pet !== "all" || kind !== "all"}
            pet={pet}
            onShowAll={showAll}
            onPending={() => chooseState("pending")}
          />
        )}
        <VetsLink />
      </div>
      {menu.element}
    </div>
  );
}

/** La cara de la mascota: su foto o su inicial. */
function Face({ animal }: { animal: AgendaAnimal }) {
  return <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.face} />;
}

/** Banda de color: resumen de hoy, fotos en abanico y la tira de días. */
function Band({
  data,
  listed,
  pending,
  day,
  onDay,
}: {
  data: RemindersData;
  listed: readonly Reminder[];
  pending: readonly Reminder[];
  day: string | null;
  onDay: (day: string) => void;
}) {
  const t = getMessages().agenda;
  const fan = [...data.animals].sort((a, b) => Number(b.photoUrl !== null) - Number(a.photoUrl !== null)).slice(0, 3);
  const late = listed.filter(isLate).length;
  const today = listed.filter((item) => item.days === 0).length;
  return (
    <Carved className={styles.band} aria-label={t.title}>
      <CarvedBlob shape={1} clip className={styles.art}>
        {fan.length > 0 ? (
          <div className={styles.fan} data-count={fan.length}>
            {fan.map((animal) => (
              <PetPhoto key={animal.id} id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.card} />
            ))}
          </div>
        ) : (
          <Icon name="calendar" className={styles.artIcon} />
        )}
      </CarvedBlob>
      <div className={styles.bandInner}>
        <div className={styles.bandHead}>
          <h1 className={styles.title}>{t.title}</h1>
          <p>{t.summary(late, today)}</p>
        </div>
        <div role="group" aria-label={t.chooseDay} className={styles.days}>
          {Array.from({ length: AHEAD_DAYS }, (_, index) => {
            const date = addDays(data.today, index);
            const count = pending.filter((item) => item.day === date).length;
            return (
              <button
                key={date}
                type="button"
                className={styles.day}
                aria-pressed={day === date}
                onClick={() => onDay(date)}
              >
                <span>{index === 0 ? t.today : formatDayShort(date).split(" ")[0]}</span>{" "}
                <b>{Number(date.slice(8))}</b>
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
    </Carved>
  );
}

function Row({ item, data, menu }: { item: Reminder; data: RemindersData; menu: Menu }) {
  const t = getMessages().agenda;
  const animal = data.animals.find((entry) => entry.id === item.animalId);
  return (
    <li className={styles.row} data-leaving={menu.isLeaving(item.key) || undefined}>
      {animal ? <Face animal={animal} /> : null}
      <div className={styles.text}>
        <span className={styles.name}>
          {item.title}
          {item.read || item.state !== "pending" ? null : (
            <span className={styles.unread}>
              <span className="visuallyHidden"> ({t.unread})</span>
            </span>
          )}
        </span>
        {reminderMeta(item, menu.petName(item.animalId), data.today)}
        <Status item={item} today={data.today} />
      </div>
      <Check item={item} menu={menu} />
      <button
        type="button"
        className={`${styles.round} ${styles.more}`}
        aria-haspopup="dialog"
        aria-expanded={menu.openKey === item.key}
        aria-label={t.moreOptions(item.title)}
        onClick={(event) => menu.openMenu(item, event.currentTarget)}
      >
        <Icon name="ellipsis" />
      </button>
    </li>
  );
}

/** Vigencia de lo pendiente o qué pasó con lo ya hecho. */
function Status({ item, today }: { item: Reminder; today: string }) {
  const t = getMessages().agenda;
  if (item.state !== "done")
    return (
      <span className={styles.status}>
        <DueChip item={item} today={today} />
      </span>
    );
  if (item.kind === "vaccine") return <span className={styles.result}>{t.vaccineApplied}</span>;
  if (item.kind === "visit") return null;
  const { status, givenTime, time, skipReason, extra } = item.view;
  const reasons = getMessages().treatments.detail.skipReasons;
  return (
    <span className={styles.result}>
      {extra ? `${t.extra} · ` : ""}
      {status === "given" ? t.givenAt(formatTime(givenTime ?? time)) : t.skipped(skipReason ? reasons[skipReason] : null)}
    </span>
  );
}

/** Marcar y desmarcar sin abrir el menú. Una vacuna se marca registrando su aplicación; una cita se abre. */
function Check({ item, menu }: { item: Reminder; menu: Menu }): ReactNode {
  const t = getMessages().agenda;
  if (item.kind === "visit")
    return (
      <Link href={detailHref(item)} className={`${styles.round} ${styles.check}`} aria-label={`${t.menu.seeVisit}: ${item.title}`}>
        <Icon name="arrowRight" />
      </Link>
    );
  if (!item.tutor || item.state === "archived") return null;
  if (item.kind === "vaccine")
    return item.state === "pending" ? (
      <Link href={vaccineHref(item)} className={`${styles.round} ${styles.check}`} aria-label={`${t.menu.vaccineGiven}: ${item.title}`}>
        <Icon name="check" />
      </Link>
    ) : null;
  if (item.state === "done")
    return item.view.status === "given" && item.view.canCorrect && !item.view.extra ? (
      <button type="button" className={`${styles.round} ${styles.check}`} aria-pressed aria-label={t.unmarkDone(item.title)} onClick={() => menu.reopen(item)}>
        <Icon name="check" />
      </button>
    ) : null;
  const ready = item.view.canMark;
  return (
    <button
      type="button"
      className={`${styles.round} ${styles.check}`}
      aria-pressed={false}
      aria-disabled={!ready || undefined}
      aria-label={ready ? t.markDone(item.title) : markableFrom(item)}
      onClick={() => (ready ? menu.mark(item) : undefined)}
    >
      <Icon name="check" />
    </button>
  );
}

/** Vacío que ayuda: dice qué hacer y ofrece la acción. */
function Empty({
  data,
  state,
  day,
  filtered,
  pet,
  onShowAll,
  onPending,
}: {
  data: RemindersData;
  state: State;
  day: string | null;
  filtered: boolean;
  pet: string;
  onShowAll: () => void;
  onPending: () => void;
}) {
  const t = getMessages().agenda;
  const tutorOf = data.animals.filter((animal) => animal.canMark);
  const [title, text] =
    data.animals.length === 0
      ? [t.empty.noPets, t.noPetsHint]
      : state === "done"
        ? [t.empty.done, t.empty.doneText]
        : state === "archived"
          ? [t.empty.archived, t.empty.archivedText]
          : day
            ? [t.empty.day(formatDayMonth(day)), t.empty.dayText]
            : filtered
              ? [t.empty.filtered, t.empty.filteredText]
              : [t.empty.pending, t.empty.pendingText];
  return (
    <div className={`${styles.empty} enter`} key={`${state}-${day}-${filtered}`}>
      <p className={styles.emptyTitle}>{title}</p>
      <p>{text}</p>
      <div className={styles.emptyActions}>
        {data.animals.length === 0 ? (
          <ButtonLink href="/mis-mascotas/nueva">
            <Icon name="plus" />
            {t.addPet}
          </ButtonLink>
        ) : state !== "pending" ? (
          <Button onClick={onPending}>{t.empty.seePending}</Button>
        ) : (
          <>
            {tutorOf.some((animal) => animal.id === pet) ? (
              <RegisterMenu animalId={pet} block={false} />
            ) : tutorOf.length > 0 ? (
              <RegisterMenu animals={tutorOf} block={false} />
            ) : null}
            {filtered || day ? (
              <Button variant="secondary" onClick={onShowAll}>
                {t.empty.showAll}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
