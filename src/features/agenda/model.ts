import { formatDose, localParts } from "@/features/treatments/format";
import type { AgendaDose } from "@/server/agenda";

/** Lo que la Agenda necesita de cada mascota (para el filtro, el avatar y su personaje). */
export type AgendaAnimal = { id: string; name: string; careGroup: string; speciesSlug: string; canMark: boolean; photoUrl: string | null; character: string | null };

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
    status: dose.status,
    extra: dose.extra,
    givenTime: dose.givenAt ? localParts(dose.givenAt, timeZone).time : null,
    skipReason: dose.skipReason,
    late: dose.status === "pending" && dose.scheduledAt < now.toISOString(),
    canMark: tutor && dose.status === "pending" && dose.scheduledAt <= markableUntil(now),
    canCorrect: tutor && (dose.status === "given" || dose.status === "skipped"),
  };
}
