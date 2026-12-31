import { ageFrom, type CivilDate, parseCivilDate, toIsoDate } from "@/domain/animals/age";
import { formatMicrochip } from "@/domain/animals/microchip";
import { listParts } from "@/domain/vaccines/suggest";
import { formatAge } from "@/features/animals/format-age";
import { initialOf } from "@/features/animals/species-icon";
import { type ConditionGroup, conditionGroups } from "@/features/conditions/format";
import { moodLabel } from "@/features/diary/mood";
import { formatRecordDate, formatWeight, givenText, nextDueText, targetsText } from "@/features/health/format";
import { reasonText } from "@/features/consults/consult-view";
import { formatDayMonthShort, formatRange, formatSchedule, formatTime, joinList, lastCivilDay, localParts } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { Appointment } from "@/server/appointments";
import type { Condition } from "@/server/conditions";
import type { DiaryEntry } from "@/server/diary";
import type { FeedingPlan } from "@/server/feeding";
import type { HealthRecord } from "@/server/health";
import type { Treatment } from "@/server/treatments";
import type { Veterinarian } from "@/server/veterinarians";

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
  /** «Croquetas de cordero. 1 taza y media. 8:00 y 19:00». */
  food: string | null;
  /** Alergias, afecciones y lo que ya pasó; siempre dice algo. */
  conditions: ConditionGroup[];
  /** Nadie ha dicho si tiene alguna: la ficha dirá «Sin registrar». */
  conditionsMissing: boolean;
  /** El más reciente primero; como mucho dos. */
  weights: { value: string; date: string }[];
  /** Filas de cada tabla, en el orden de sus columnas. */
  treatments: string[][];
  vaccines: string[][];
  /** Contra qué, qué se le dio, cuándo y la próxima fecha. */
  parasites: string[][];
  notes: string[][];
  /** Las notas son las que eligió en la cita, no las más recientes. */
  notesChosen: boolean;
  /** Su diario, del día más reciente al más antiguo; el PDF deja los que caben en el periodo. */
  diary: { day: string; row: string[] }[];
  /** Su próxima cita: a qué va y qué quiere preguntar. */
  visit: { reason: string; questions: string[] } | null;
  /** «Dra. Ruiz, Clínica Patitas, 667 000 0000». */
  vet: string | null;
};

/** Cuántos días del diario puede llevar. */
export const DIARY_PERIODS = [7, 30, 90] as const;
export type DiaryPeriod = (typeof DIARY_PERIODS)[number];

const NOTES = 5;
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export function reportData({
  animal,
  conditions,
  records,
  treatments,
  documented,
  diary,
  feeding,
  timeZone,
  visit,
  vet,
  today,
}: {
  animal: AnimalDetail;
  conditions: readonly Condition[];
  /** Del más reciente al más antiguo. */
  records: readonly HealthRecord[];
  treatments: readonly Treatment[];
  /** Registros con algún documento adjunto. */
  documented: ReadonlySet<string>;
  /** Lo más reciente primero. */
  diary: readonly DiaryEntry[];
  /** Lo que come ahora. */
  feeding: FeedingPlan | null;
  timeZone: string;
  visit: Appointment | null;
  /** Su veterinario habitual. */
  vet: Veterinarian | null;
  today: CivilDate;
}): ReportData {
  const t = getMessages().report.pdf;
  const missing = t.missing;
  const { signs } = getMessages().diary;
  const todayIso = toIsoDate(today);
  // Lo anulado nunca sale en la ficha.
  const valid = records.filter((record) => record.status !== "voided");
  const notes = valid.filter((record) => record.kind === "note" && record.note);
  const chosen = notes.filter((record) => visit?.noteIds.includes(record.id));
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
    food: feeding && [feeding.food, feeding.portion, joinList(feeding.times.map(formatTime))].filter(Boolean).map((part) => oneLine(part!)).join(". "),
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
    parasites: valid.flatMap((record) =>
      (record.parasite?.targets ?? []).map((item) => [targetsText([item]), givenText(record.parasite!), date(record), nextDueText(item) ?? missing]),
    ),
    notes: (chosen.length > 0 ? chosen : notes.slice(0, NOTES)).map((record) => [date(record), oneLine(record.note ?? "")]),
    notesChosen: chosen.length > 0,
    diary: diary.map((entry) => {
      const { date: day, time } = localParts(entry.occurredAt, timeZone);
      const noted = [entry.signs.map((sign) => signs[sign]).join(", "), entry.note && oneLine(entry.note)].filter(Boolean).join(". ");
      return { day, row: [`${formatDayMonthShort(day)}, ${formatTime(time)}`, entry.mood ? moodLabel(entry.mood, animal.sex) : "", noted] };
    }),
    visit: visit && {
      reason: [reasonText(visit.reason), visit.detail && oneLine(visit.detail)].filter(Boolean).join(". "),
      questions: visit.questions.map(oneLine),
    },
    vet: vet && [vet.name, vet.clinic, vet.phone].filter(Boolean).join(", "),
  };
}
