import "server-only";
import type { IconName } from "@/design-system/icons";
import { daysBetween } from "@/domain/animals/age";
import { formatDayInMonth, formatRecordDate, recordTitle } from "@/features/health/format";
import { kindIcons } from "@/features/health/kind-icons";
import { formatDose, formatTime, localParts } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { listMyLatestDoses } from "@/server/agenda";
import { listMyLatestCare } from "@/server/health";

export type RecentCare = {
  key: string;
  icon: IconName;
  href: `/mis-mascotas/${string}`;
  /** «Vacuna» o «Tratamiento», si el nombre solo no lo dice. */
  kind: string | null;
  title: string;
  detail: string;
  /** «Hoy», «Ayer», «20 dic». */
  when: string;
  /** «, hoy a las 8:00». */
  sentence: string;
  /** Para ordenar: día y, en las tomas, hora. */
  at: string;
};

/** Lo último que se hizo, tomas y registros juntos. Solo se pide cuando queda poco o nada pendiente. */
export async function loadRecentCare(input: {
  timeZone: string;
  today: string;
  animals: readonly { id: string; name: string }[];
  limit: number;
  /** Solo lo de una mascota (su perfil). */
  animalId?: string;
}): Promise<RecentCare[]> {
  const { today, timeZone, limit, animalId } = input;
  const t = getMessages().home;
  const { kinds } = getMessages().health.detail;
  const [doses, records] = await Promise.all([listMyLatestDoses(limit, animalId), listMyLatestCare(limit, animalId)]);
  const petName = (id: string) => input.animals.find((animal) => animal.id === id)?.name ?? "";
  const relative = (date: string) => {
    const ago = daysBetween(date, today);
    return ago === 0 ? t.after.today : ago === 1 ? t.after.yesterday : null;
  };

  const items = [
    ...doses.map((dose) => {
      const { date, time } = localParts(dose.givenAt, timeZone);
      const when = relative(date) ?? formatDayInMonth(date, "day");
      return {
        at: `${date} ${time}`,
        key: dose.id,
        icon: "pill" as const,
        href: `/mis-mascotas/${dose.animalId}/tratamientos/${dose.treatmentId}` as const,
        kind: kinds.treatment,
        title: dose.medication,
        detail: `${kinds.treatment} · ${petName(dose.animalId)} · ${formatDose(dose.doseAmount, dose.doseUnit, dose.doseUnitOther)}`,
        when,
        sentence: t.next.lastAt(when.toLocaleLowerCase("es-MX"), formatTime(time)),
      };
    }),
    ...records.map((record) => {
      const exact = record.precision === "day";
      const near = exact ? relative(record.occurredOn) : null;
      const sameYear = record.occurredOn.slice(0, 4) === today.slice(0, 4);
      const when = near ?? (exact && sameYear ? formatDayInMonth(record.occurredOn, "day") : formatRecordDate(record.occurredOn, record.precision, "short"));
      const weight = record.kind === "weight";
      return {
        at: record.occurredOn,
        key: record.id,
        icon: kindIcons[record.kind],
        href: `/mis-mascotas/${record.animalId}/${record.kind === "visit" ? "consultas" : "registros"}/${record.id}` as const,
        kind: record.kind === "vaccine" || record.kind === "parasite" ? kinds[record.kind] : null,
        title: weight ? getMessages().health.detail.kinds.weight : recordTitle(record),
        detail: weight ? `${petName(record.animalId)} · ${recordTitle(record)}` : record.kind === "vaccine" || record.kind === "parasite" ? `${kinds[record.kind]} · ${petName(record.animalId)}` : petName(record.animalId),
        when,
        sentence: t.next.lastAt(when.toLocaleLowerCase("es-MX"), null),
      };
    }),
  ];
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
