import { formatDayLong, formatDayShort, formatDose, lastCivilDay, localParts } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { addDays } from "@/features/treatments/schemas";
import type { HealthRecord } from "@/server/health";
import type { AgendaDose } from "@/server/agenda";

/** Lo que la Agenda necesita de cada mascota (para el filtro y el avatar). */
export type AgendaAnimal = { id: string; name: string; careGroup: string; canMark: boolean; photoUrl: string | null };

export type Period = "morning" | "afternoon" | "night";

export type TodayDose = {
  kind: "dose";
  id: string;
  animalId: string;
  treatmentId: string;
  medication: string;
  dose: string;
  /** Hora local «HH:MM» de la toma y su fecha. */
  time: string;
  date: string;
  timeZone: string;
  period: Period;
  status: AgendaDose["status"];
  extra: boolean;
  givenTime: string | null;
  skipReason: AgendaDose["skipReason"];
  /** Ya pasó su hora y sigue pendiente. */
  late: boolean;
  /** Se ofrece marcar (pendiente, hora cercana o pasada, tutor, tratamiento activo). */
  canMark: boolean;
  /** Se ofrece corregir (registrada, tutor, tratamiento activo). */
  canCorrect: boolean;
};

export type TodayVaccine = { kind: "vaccine"; id: string; animalId: string; name: string };

export type UpcomingRow =
  | { kind: "dose"; key: string; animalId: string; treatmentId: string; medication: string; times: string[] }
  | { kind: "vaccine"; key: string; animalId: string; recordId: string; name: string };

export type UpcomingDay = { date: string; label: string; detail: string; rows: UpcomingRow[]; lastOf: { animalId: string; medication: string }[] };

export type AgendaData = {
  today: string;
  todayLabel: string;
  animals: AgendaAnimal[];
  vaccines: TodayVaccine[];
  doses: TodayDose[];
  upcoming: UpcomingDay[];
};

const periodOf = (time: string): Period => (time < "12:00" ? "morning" : time < "19:00" ? "afternoon" : "night");

/** Con cuánta anticipación se ofrece «Administrada» (minutos). */
const EARLY_MINUTES = 60;

/** Hasta cuándo se ofrece marcar una toma: un poco antes de su hora. */
const markableUntil = (now: Date) => new Date(now.getTime() + EARLY_MINUTES * 60000).toISOString();

/** Una toma de la Agenda o del detalle de su tratamiento, con lo que se puede hacer con ella. */
export function toDoseView(
  dose: Omit<AgendaDose, "route" | "period" | "note">,
  { timeZone, now, isTutor }: { timeZone: string; now: Date; isTutor: boolean },
): TodayDose {
  const { date, time } = localParts(dose.scheduledAt, timeZone);
  const tutor = isTutor && dose.treatmentActive;
  return {
    kind: "dose",
    id: dose.id,
    animalId: dose.animalId,
    treatmentId: dose.treatmentId,
    medication: dose.medication,
    dose: formatDose(dose.doseAmount, dose.doseUnit, dose.doseUnitOther),
    time,
    date,
    timeZone,
    period: periodOf(time),
    status: dose.status,
    extra: dose.extra,
    givenTime: dose.givenAt ? localParts(dose.givenAt, timeZone).time : null,
    skipReason: dose.skipReason,
    late: dose.status === "pending" && dose.scheduledAt < now.toISOString(),
    canMark: tutor && dose.status === "pending" && dose.scheduledAt <= markableUntil(now),
    canCorrect: tutor && (dose.status === "given" || dose.status === "skipped"),
  };
}

/** Arma la Agenda: hoy (por mañana, tarde y noche) y los 14 días siguientes. */
export function buildAgenda(input: {
  doses: readonly AgendaDose[];
  vaccines: readonly HealthRecord[];
  animals: readonly AgendaAnimal[];
  timeZone: string;
  today: string;
  now: Date;
}): AgendaData {
  const { timeZone, today, now } = input;
  const canMark = new Set(input.animals.filter((animal) => animal.canMark).map((animal) => animal.id));

  const doses: TodayDose[] = [];
  const byDay = new Map<string, Map<string, UpcomingRow & { kind: "dose" }>>();
  for (const dose of input.doses) {
    const { date, time } = localParts(dose.scheduledAt, timeZone);
    if (date === today) {
      doses.push(toDoseView(dose, { timeZone, now, isTutor: canMark.has(dose.animalId) }));
    } else if (date > today && !dose.extra) {
      const rows = byDay.get(date) ?? new Map();
      const row = rows.get(dose.treatmentId) ?? {
        kind: "dose" as const,
        key: `${date}-${dose.treatmentId}`,
        animalId: dose.animalId,
        treatmentId: dose.treatmentId,
        medication: dose.medication,
        times: [],
      };
      row.times.push(time);
      rows.set(dose.treatmentId, row);
      byDay.set(date, rows);
    }
  }

  const vaccines: TodayVaccine[] = [];
  const vaccineDays = new Map<string, UpcomingRow[]>();
  for (const record of input.vaccines) {
    const due = record.vaccine?.nextDueOn;
    if (!due || !record.vaccine) continue;
    if (due === today) vaccines.push({ kind: "vaccine", id: record.id, animalId: record.animalId, name: record.vaccine.name });
    else if (due > today && due <= addDays(today, 14)) {
      const list = vaccineDays.get(due) ?? [];
      list.push({ kind: "vaccine", key: `${due}-${record.id}`, animalId: record.animalId, recordId: record.id, name: record.vaccine.name });
      vaccineDays.set(due, list);
    }
  }

  // Último día de cada tratamiento activo, para «último día de…».
  const lastDay: Record<string, string> = {};
  for (const dose of input.doses) if (dose.treatmentActive) lastDay[dose.treatmentId] ??= lastCivilDay(dose.period);

  const upcoming: UpcomingDay[] = [];
  for (let n = 1; n <= 14; n++) {
    const date = addDays(today, n);
    const doseRows = [...(byDay.get(date)?.values() ?? [])];
    const rows: UpcomingRow[] = [...doseRows, ...(vaccineDays.get(date) ?? [])];
    if (rows.length === 0) continue;
    const long = formatDayLong(date);
    const [weekday = "", ...rest] = long.split(" ");
    upcoming.push({
      date,
      label: n === 1 ? getMessages().agenda.tomorrow : `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${rest[0] ?? ""}`,
      detail: n === 1 ? long : (formatDayShort(date).split(" ").at(-1) ?? ""),
      rows,
      lastOf: doseRows
        .filter((row) => lastDay[row.treatmentId] === date)
        .map((row) => ({ animalId: row.animalId, medication: row.medication })),
    });
  }

  return {
    today,
    todayLabel: (() => {
      const long = formatDayLong(today);
      return long.charAt(0).toUpperCase() + long.slice(1);
    })(),
    animals: [...input.animals],
    vaccines,
    doses,
    upcoming,
  };
}
