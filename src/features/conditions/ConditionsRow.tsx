import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";
import { conditionsSummary } from "./format";

export const conditionsHref = (animalId: string) => `/mis-mascotas/${animalId}/antecedentes` as const;

/** Renglón del perfil que lleva a los antecedentes: lo que tiene, lo que dijiste o la invitación a contarlo. */
export function ConditionsRow({ animal, conditions }: { animal: AnimalDetail; conditions: readonly Condition[] }) {
  const { title, profile: t } = getMessages().conditions;
  const lead = <ArtDot icon="firstAid" />;
  const href = conditionsHref(animal.id);
  const summary = conditionsSummary(conditions, animal.alerts);
  if (summary) return <EntryRow href={href} lead={lead} kicker={title} title={summary} />;
  if (animal.noConditionsOn)
    return (
      <EntryRow href={href} lead={lead} kicker={title} title={t.none}>
        {t.noneText(formatRecordDate(animal.noConditionsOn, "day", "short"))}
      </EntryRow>
    );
  return (
    <EntryRow href={href} lead={lead} tone="add" title={t.ask}>
      {t.askText}
    </EntryRow>
  );
}
