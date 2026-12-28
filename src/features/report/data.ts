import { ageFrom, type CivilDate, parseCivilDate, toIsoDate } from "@/domain/animals/age";
import { formatMicrochip } from "@/domain/animals/microchip";
import { listParts } from "@/domain/vaccines/suggest";
import { formatAge } from "@/features/animals/format-age";
import { initialOf } from "@/features/animals/species-icon";
import { type ConditionGroup, conditionGroups } from "@/features/conditions/format";
import { formatRecordDate, formatWeight, nextDueText } from "@/features/health/format";
import { formatRange, formatSchedule, lastCivilDay } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";
import type { HealthRecord } from "@/server/health";
import type { Treatment } from "@/server/treatments";

/** Todo lo que puede llevar la ficha, ya en texto. Lo que falta es null: el PDF dice «Sin registrar». */
export type ReportData = {
  name: string;
  /** «Perro · Mestizo · macho, esterilizado». */
  kind: string;
  /** Hoy en la zona de la persona (AAAA-MM-DD) y escrito. */
  today: string;
  generatedOn: string;
  photoUrl: string | null;
  initial: string;
  birth: string | null;
  age: string | null;
  microchip: string | null;
  marks: string | null;
  /** Alergias, afecciones y lo que ya pasó; siempre dice algo. */
  conditions: ConditionGroup[];
  /** Nadie ha dicho si tiene alguna: la ficha dirá «Sin registrar». */
  conditionsMissing: boolean;
  /** El más reciente primero; como mucho dos. */
  weights: { value: string; date: string }[];
  /** Filas de cada tabla, en el orden de sus columnas. */
  treatments: string[][];
  vaccines: string[][];
  notes: string[][];
};

const NOTES = 5;
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export function reportData({
  animal,
  conditions,
  records,
  treatments,
  documented,
  today,
}: {
  animal: AnimalDetail;
  conditions: readonly Condition[];
  /** Del más reciente al más antiguo. */
  records: readonly HealthRecord[];
  treatments: readonly Treatment[];
  /** Registros con algún documento adjunto. */
  documented: ReadonlySet<string>;
  today: CivilDate;
}): ReportData {
  const t = getMessages().report.pdf;
  const missing = t.missing;
  const todayIso = toIsoDate(today);
  // Lo anulado nunca sale en la ficha.
  const valid = records.filter((record) => record.status !== "voided");
  const date = (record: HealthRecord) => formatRecordDate(record.occurredOn, record.precision, "short");
  const sterilized = { yes: t.sterilized(animal.sex), no: t.notSterilized, unknown: null }[animal.sterilized ?? "unknown"];
  const sex = animal.sex && animal.sex !== "unknown" ? t.sex[animal.sex] : null;
  return {
    name: animal.name,
    kind: [animal.speciesName, animal.breed, [sex, sterilized].filter(Boolean).join(", ")].filter(Boolean).join(" · "),
    today: todayIso,
    generatedOn: formatRecordDate(todayIso, "day"),
    photoUrl: animal.photoUrl,
    initial: initialOf(animal.name),
    birth: animal.birthDate && animal.birthDatePrecision ? formatRecordDate(animal.birthDate, animal.birthDatePrecision, "short") : null,
    age: animal.birthDate
      ? formatAge(ageFrom(parseCivilDate(animal.birthDate), animal.birthDatePrecision, today))
      : null,
    microchip: animal.microchip && formatMicrochip(animal.microchip),
    marks: animal.marks && oneLine(animal.marks),
    conditions: conditionGroups(animal, conditions),
    conditionsMissing: conditions.length === 0 && !animal.alerts && !animal.noConditionsOn,
    weights: valid.flatMap((record) => (record.weight ? [{ value: formatWeight(record.weight), date: date(record) }] : [])).slice(0, 2),
    treatments: treatments
      .filter((item) => item.status === "active" && lastCivilDay(item) >= todayIso)
      .map((item) => [
        item.medication,
        oneLine([formatSchedule(item), item.instructions].filter(Boolean).join(". ")),
        formatRange(item.startsAtLocal.slice(0, 10), lastCivilDay(item)),
        item.prescribedBy ?? missing,
      ]),
    vaccines: valid.flatMap((record) =>
      record.vaccine
        ? [
            [
              record.vaccine.parts ? t.vaccineWith(record.vaccine.name, listParts(record.vaccine.parts)) : record.vaccine.name,
              date(record),
              nextDueText(record.vaccine) ?? missing,
              record.vaccine.administeredBy ?? missing,
              documented.has(record.id) ? t.withDocument : t.withoutDocument,
            ],
          ]
        : [],
    ),
    notes: valid
      .filter((record) => record.kind === "note" && record.note)
      .slice(0, NOTES)
      .map((record) => [date(record), oneLine(record.note ?? "")]),
  };
}
