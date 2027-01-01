import type { CareState } from "@/domain/care/suggest";
import { targetsOf } from "@/domain/parasites/parasites";
import { getMessages } from "@/i18n";
import type { HealthRecord } from "@/server/health";
import { ArtDot, EntryRow } from "./EntryRow";
import { formatRecordDate, formatUntil, targetsText } from "./format";
import { SectionTitle } from "./HealthParts";

const icons = { worms: "pill", fleas_ticks: "shieldCheck", heartworm: "heart" } as const;

/**
 * De qué está protegida: lo último que se le dio contra cada cosa y cuándo le
 * toca otra vez. Lo del corazón, sin registro, es una pregunta para su
 * veterinario: depende de la zona.
 */
export function Protection({
  animalId,
  species,
  records,
  care,
  canEdit,
  today,
}: {
  animalId: string;
  species: string;
  /** De lo más reciente a lo más antiguo. */
  records: readonly HealthRecord[];
  care: CareState | null;
  canEdit: boolean;
  today: string;
}) {
  const t = getMessages().health.parasites.protection;
  const given = records.filter((record) => record.parasite && record.status === "active");
  const possible = targetsOf(species);
  // A peces y anfibios no se les da por costumbre: sale solo si ya hay algo.
  if (given.length === 0 && (!canEdit || possible.length === 1)) return null;
  const rows = possible.flatMap((target) => {
    const last = given.find((record) => record.parasite!.targets.some((item) => item.target === target));
    const title = targetsText([{ target }]);
    const lead = <ArtDot icon={icons[target]} />;
    if (last) {
      const due = last.parasite!.targets.find((item) => item.target === target)!.nextDueOn;
      return [
        <EntryRow
          key={target}
          href={`/mis-mascotas/${animalId}/registros/${last.id}`}
          lead={lead}
          tone={due && due <= today ? "highlight" : undefined}
          title={title}
          tag={due ? (due <= today ? t.now : formatUntil(due, today)) : undefined}
        >
          {t.last(formatRecordDate(last.occurredOn, last.precision, "short"))}
        </EntryRow>,
      ];
    }
    if (!canEdit) return [];
    if (target === "heartworm")
      return care && !care.answers.heartworm_prevention
        ? [
            <EntryRow key={target} href={`/mis-mascotas/${animalId}/preguntar`} lead={lead} title={title}>
              {t.ask}
            </EntryRow>,
          ]
        : [];
    return [
      <EntryRow key={target} href={`/mis-mascotas/${animalId}/registrar/desparasitar`} lead={lead} tone="add" title={title}>
        {t.none}
      </EntryRow>,
    ];
  });
  return (
    <>
      <SectionTitle>{t.title}</SectionTitle>
      {rows}
    </>
  );
}
