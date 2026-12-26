import { lifeSpan } from "@/domain/animals/remembrance";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";

type Life = Pick<AnimalDetail, "birthDate" | "birthDatePrecision" | "deceasedOn" | "deceasedPrecision">;

/** «Vivió 13 años», si se saben las dos fechas. */
export function livedText(animal: Life): string | null {
  const t = getMessages().farewell.past;
  const span = lifeSpan(
    { date: animal.birthDate, precision: animal.birthDatePrecision },
    { date: animal.deceasedOn, precision: animal.deceasedPrecision },
  );
  if (span.kind === "years") return t.yearsLived(span.years, span.approximate);
  return span.kind === "months" ? t.monthsLived(span.months, span.approximate) : null;
}
