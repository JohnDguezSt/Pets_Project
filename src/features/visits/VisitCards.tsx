import { daysBetween } from "@/domain/animals/age";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { formatDayLong, formatTime } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import type { Appointment } from "@/server/appointments";
import type { Veterinarian } from "@/server/veterinarians";
import { vetOf, visitHref } from "./visit-view";

/** Con más, las demás se ven en la Agenda. */
const MAX_CARDS = 3;

/** Las citas pendientes de una mascota, al principio de su Resumen. */
export function VisitCards({ visits, vets, today }: { visits: readonly Appointment[]; vets: readonly Veterinarian[]; today: string }) {
  const t = getMessages().visits;
  const chip = getMessages().agenda.chip;
  return visits.slice(0, MAX_CARDS).map((visit) => {
    const days = daysBetween(today, visit.date);
    const when = [formatDayLong(visit.date), visit.time && formatTime(visit.time)].filter(Boolean).join(", ");
    return (
      <EntryRow
        key={visit.id}
        href={visitHref(visit)}
        lead={<ArtDot icon="calendarCheck" />}
        tone="highlight"
        kicker={days < 0 ? t.summary.passed : t.summary.next}
        title={t.titles[visit.reason]}
        tag={days < 0 ? chip.passed : days === 0 ? chip.today : days === 1 ? chip.tomorrow : chip.inDays(days)}
      >
        {[when, vetOf(visit, vets)?.name ?? visit.veterinarian].filter(Boolean).join(" · ")}
      </EntryRow>
    );
  });
}
