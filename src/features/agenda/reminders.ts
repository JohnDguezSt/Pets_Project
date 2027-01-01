import { daysBetween } from "@/domain/animals/age";
import { parasiteStateKey, type ParasiteTarget } from "@/domain/parasites/parasites";
import { vaccinePurpose } from "@/domain/vaccines/purpose";
import { partsAs } from "@/domain/vaccines/suggest";
import { formatDateShort, joinList, formatDayMonthShort, formatTime, localParts } from "@/features/treatments/format";
import { addDays } from "@/features/treatments/schemas";
import { getMessages } from "@/i18n";
import type { AgendaDose } from "@/server/agenda";
import type { Appointment } from "@/server/appointments";
import type { HealthRecord } from "@/server/health";
import { targetsText } from "@/features/health/format";
import type { ReminderState, ReminderStates } from "@/server/reminders";
import type { Veterinarian } from "@/server/veterinarians";
import { type AgendaAnimal, toDoseView, type TodayDose } from "./model";

/** Días hacia atrás en que una toma sin marcar sigue apareciendo como atrasada. */
export const OVERDUE_DAYS = 3;
/** Días hacia adelante que se muestran de los tratamientos: los de la tira más ancha. */
export const AHEAD_DAYS = 21;
/** Días que lo ya hecho y lo archivado siguen a la vista. */
export const DONE_DAYS = 14;
const VACCINE_DONE_DAYS = 30;

type Common = {
  /** Identidad estable en la lista. */
  key: string;
  animalId: string;
  title: string;
  /** Día en que aparece: el suyo o, si se pospuso, el nuevo. */
  day: string;
  /** Días desde hoy; negativo si está atrasado. */
  days: number;
  state: "pending" | "done" | "archived";
  read: boolean;
  /** Hasta cuándo se pospuso el aviso, si sigue pospuesto. */
  snoozed: { date: string; time: string } | null;
  /** Se repite de un día anterior: solo se ve al elegir su día en la tira. */
  repeat: boolean;
  /** Quien puede marcar, omitir y terminar (tutor o tutora). */
  tutor: boolean;
};

export type DoseReminder = Common & {
  kind: "dose";
  /** Las tomas que reúne: una, o todas las de un día futuro. */
  ids: string[];
  treatmentId: string;
  dose: string;
  date: string;
  /** Horas locales «HH:MM», en orden. */
  times: string[];
  /** Instante de la primera toma. */
  at: string;
  /** Ya pasó su hora, hoy. */
  late: boolean;
  view: TodayDose;
};

export type VaccineReminder = Common & {
  kind: "vaccine";
  recordId: string;
  /** Próxima fecha; en las ya aplicadas, la fecha de aplicación. */
  date: string;
  /** La sugirió la app: falta confirmarla con el veterinario. */
  suggested: boolean;
  /** Para qué sirve, en una frase; null si no la conocemos. */
  purpose: string | null;
};

/** Lo que le toca contra parásitos: junta lo de un mismo registro que toca el mismo día. */
export type ParasiteReminder = Common & {
  kind: "parasite";
  recordId: string;
  targets: ParasiteTarget[];
  /** Próxima fecha; en lo ya hecho, el día en que se le dio. */
  date: string;
  suggested: boolean;
};

/** Lo que toca un día, sin hora. */
export type DayReminder = VaccineReminder | ParasiteReminder;

/** Una cita: siempre a la vista hasta que se cancela o se cuenta cómo les fue. No se pospone ni se archiva. */
export type VisitReminder = Common & {
  kind: "visit";
  visit: Appointment;
  date: string;
};

export type Reminder = DoseReminder | VaccineReminder | ParasiteReminder | VisitReminder;

/** Una cita que ya pasó no está atrasada: solo falta contar cómo les fue. */
export const isPassedVisit = (item: Reminder) => item.kind === "visit" && item.days < 0;
/** Lo que se quedó sin hacer. */
export const isLate = (item: Reminder) => item.days < 0 && item.kind !== "visit";

export type RemindersData = {
  today: string;
  timeZone: string;
  animals: AgendaAnimal[];
  vets: Veterinarian[];
  reminders: Reminder[];
};


const vaccineKey = (animalId: string, name: string) =>
  `${animalId}:${name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLocaleLowerCase("es-MX")}`;

/** Todos los recordatorios de la persona, ya con lo que hizo con cada aviso. */
export function buildReminders(input: {
  doses: readonly AgendaDose[];
  /** Vacunas y desparasitaciones vigentes, de lo más reciente a lo más antiguo. */
  records: readonly HealthRecord[];
  /** Las pendientes. */
  visits: readonly Appointment[];
  states: ReminderStates;
  animals: readonly AgendaAnimal[];
  timeZone: string;
  today: string;
  now: Date;
}): Reminder[] {
  const { timeZone, today, now } = input;
  const animals = new Map(input.animals.map((animal) => [animal.id, animal]));
  const nowIso = now.toISOString();

  /** Lo común de un aviso, según lo que hizo la persona con él. */
  const base = (state: ReminderState | undefined, date: string) => {
    const until = state?.snoozedUntil && Date.parse(state.snoozedUntil) > now.getTime() ? state.snoozedUntil : null;
    const snoozed = until ? localParts(until, timeZone) : null;
    const day = snoozed && snoozed.date > date ? snoozed.date : date;
    return { snoozed, day, days: daysBetween(today, day), read: state?.read ?? false };
  };

  const list: Reminder[] = [];
  const future = new Map<string, DoseReminder>();
  /** Tratamientos que ya tienen algo pendiente hoy o en un día anterior al que se revisa. */
  const shown = new Set<string>();

  for (const dose of [...input.doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))) {
    const animal = animals.get(dose.animalId);
    const state = input.states.doses.get(dose.id);
    if (!animal || state?.dismissed) continue;
    const view = toDoseView(dose, { timeZone, now, isTutor: animal.canMark });
    const done = dose.status !== "pending";
    if (!done && !dose.treatmentActive) continue;
    const common = base(state, view.date);
    const status = done ? "done" : state?.archived ? "archived" : "pending";
    const overdue = daysBetween(today, view.date);
    if (status === "pending" && overdue < -OVERDUE_DAYS) continue;
    if (status !== "pending" && overdue < -DONE_DAYS) continue;

    const groupKey = `${dose.treatmentId}:${view.date}:${status}:${common.day}`;
    const group = status === "pending" && view.date > today ? future.get(groupKey) : undefined;
    if (group) {
      group.ids.push(dose.id);
      group.times.push(view.time);
      group.read &&= common.read;
      continue;
    }
    const reminder: DoseReminder = {
      ...common,
      kind: "dose",
      key: dose.id,
      ids: [dose.id],
      animalId: dose.animalId,
      treatmentId: dose.treatmentId,
      title: dose.medication,
      dose: view.dose,
      date: view.date,
      times: [view.time],
      at: dose.scheduledAt,
      late: view.date === today && !done && dose.scheduledAt < nowIso,
      state: status,
      repeat: status === "pending" && view.date > today && shown.has(dose.treatmentId),
      tutor: animal.canMark,
      view,
    };
    if (status === "pending" && view.date >= today) shown.add(dose.treatmentId);
    if (status === "pending" && view.date > today) future.set(groupKey, reminder);
    list.push(reminder);
  }

  // De cada vacuna cuenta la aplicación más reciente: una dosis nueva reemplaza la fecha anterior.
  const seen = new Set<string>();
  for (const record of input.records) {
    const animal = animals.get(record.animalId);
    if (!animal || !record.vaccine) continue;
    const common = { kind: "vaccine" as const, animalId: record.animalId, recordId: record.id, title: record.vaccine.name, purpose: vaccinePurpose(animal.speciesSlug, record.vaccine.name, record.vaccine.parts), tutor: animal.canMark, repeat: false };
    if (record.precision === "day" && record.occurredOn <= today && daysBetween(record.occurredOn, today) <= VACCINE_DONE_DAYS)
      list.push({
        ...common,
        key: `${record.id}:done`,
        date: record.occurredOn,
        suggested: false,
        day: record.occurredOn,
        days: daysBetween(today, record.occurredOn),
        state: "done",
        read: true,
        snoozed: null,
      });
    const replaced = seen.has(vaccineKey(record.animalId, record.vaccine.name));
    // Una combinada también reemplaza la fecha de las sueltas que incluye.
    for (const name of [record.vaccine.name, ...partsAs(record.vaccine.parts)]) seen.add(vaccineKey(record.animalId, name));
    if (replaced) continue;
    const due = record.vaccine.nextDueOn;
    if (!due) continue;
    const saved = input.states.vaccines.get(record.id);
    const state = saved?.dueOn === due ? saved : undefined;
    if (state?.dismissed) continue;
    list.push({ ...common, ...base(state, due), key: record.id, date: due, suggested: record.vaccine.nextDueSuggested, state: state?.archived ? "archived" : "pending" });
  }

  // De cada cosa que se previene cuenta lo último que se le dio.
  const covered = new Set<string>();
  for (const record of input.records) {
    const animal = animals.get(record.animalId);
    if (!animal || !record.parasite) continue;
    const common = { kind: "parasite" as const, animalId: record.animalId, recordId: record.id, tutor: animal.canMark, repeat: false };
    if (record.occurredOn <= today && daysBetween(record.occurredOn, today) <= VACCINE_DONE_DAYS)
      list.push({
        ...common,
        key: `${record.id}:done`,
        title: targetsText(record.parasite.targets),
        targets: record.parasite.targets.map(({ target }) => target),
        date: record.occurredOn,
        suggested: false,
        day: record.occurredOn,
        days: daysBetween(today, record.occurredOn),
        state: "done",
        read: true,
        snoozed: null,
      });
    const together = new Map<string, ParasiteReminder>();
    for (const { target, nextDueOn: due, nextDueSuggested } of record.parasite.targets) {
      const key = `${record.animalId}:${target}`;
      if (covered.has(key)) continue;
      covered.add(key);
      if (!due) continue;
      const saved = input.states.vaccines.get(parasiteStateKey(record.id, target));
      const state = saved?.dueOn === due ? saved : undefined;
      if (state?.dismissed) continue;
      const own = { ...base(state, due), state: state?.archived ? ("archived" as const) : ("pending" as const) };
      const group = `${due}:${own.state}:${own.day}:${own.snoozed?.time ?? ""}`;
      const same = together.get(group);
      if (same) {
        same.targets.push(target);
        same.title = targetsText(same.targets.map((item) => ({ target: item })));
        same.suggested ||= nextDueSuggested;
        same.read &&= own.read;
        continue;
      }
      const reminder: ParasiteReminder = { ...common, ...own, key: `${record.id}:${target}`, title: targetsText([{ target }]), targets: [target], date: due, suggested: nextDueSuggested };
      together.set(group, reminder);
      list.push(reminder);
    }
  }

  for (const visit of input.visits) {
    const animal = animals.get(visit.animalId);
    if (!animal) continue;
    list.push({
      kind: "visit",
      key: visit.id,
      animalId: visit.animalId,
      title: getMessages().visits.titles[visit.reason],
      visit,
      date: visit.date,
      day: visit.date,
      days: daysBetween(today, visit.date),
      state: "pending",
      read: true,
      snoozed: null,
      repeat: false,
      tutor: animal.canMark,
    });
  }
  return list.sort(byDate);
}

/** Dentro de un día: lo que no tiene hora, primero. */
const hour = (item: Reminder) => {
  const time = item.kind === "dose" ? item.times[0] : item.kind === "visit" ? item.visit.time : null;
  return time ? `${item.date} ${time}` : "";
};
export const byDate = (a: Reminder, b: Reminder) =>
  a.day.localeCompare(b.day) || hour(a).localeCompare(hour(b)) || a.title.localeCompare(b.title, "es-MX");

/** Qué tipo de cuidado es, en palabras: «Vacuna», «Tratamiento» o «Cita». */
export const kindName = (item: Reminder): string => getMessages().agenda.kinds[item.kind];

/** «Vacuna de Zeus»; sin nombre, «Vacuna». */
export const kindOf = (item: Reminder, petName?: string): string => (petName ? getMessages().agenda.kindOf(kindName(item), petName) : kindName(item));

/** «Tratamiento · Thor · 2 gotas · 9:00»; de otro día, con su fecha («29 dic») y, si está lejos, el año. */
export const reminderMeta = (item: Reminder, petName: string, today: string): string =>
  [kindName(item), reminderData(item, petName, today)].filter(Boolean).join(" · ");

/** Lo mismo, donde el tipo ya se dijo. */
export function reminderData(item: Reminder, petName: string, today: string): string {
  const day = item.date === today ? null : (Math.abs(daysBetween(today, item.date)) > 300 ? formatDateShort : formatDayMonthShort)(item.date);
  if (item.kind === "visit") {
    const when = [day, item.visit.time && formatTime(item.visit.time)].filter(Boolean).join(", ");
    return [petName, when].filter(Boolean).join(" · ");
  }
  return [petName, item.kind === "dose" ? item.dose : null, day, item.kind === "dose" ? joinList(item.times.map(formatTime)) : null].filter(Boolean).join(" · ");
}

/** Hasta dónde se posponen los avisos: minutos en una toma; días, a las 9:00, en lo que no tiene hora. */
export const SNOOZE = { dose: [30, 60, 120], vaccine: [1, 3, 7] } as const;

/** El nuevo momento: cuenta desde la hora de la toma o desde ahora, lo que sea después. */
export const snoozeDoseUntil = (item: DoseReminder, minutes: number, now: Date) =>
  new Date(Math.max(now.getTime(), Date.parse(item.at)) + minutes * 60_000).toISOString();

export const snoozeVaccineDay = (item: DayReminder, days: number, today: string) =>
  addDays(item.day > today ? item.day : today, days);
