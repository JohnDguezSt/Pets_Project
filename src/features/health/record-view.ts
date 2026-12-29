import type { DocumentView } from "@/features/documents/views";
import { vaccinePurpose } from "@/domain/vaccines/purpose";
import { listParts } from "@/domain/vaccines/suggest";
import { getMessages } from "@/i18n";
import type { HealthRecord, HealthRecordVersion } from "@/server/health";
import { formatRecordDate, nextDueText, recordTitle } from "./format";
import { reasonText } from "@/features/consults/consult-view";
import { type HealthFormValues, valuesFromRecord } from "./form-state";

/** Un registro listo para su ventana: textos ya resueltos en el servidor. */
export type RecordView = {
  id: string;
  kind: HealthRecord["kind"];
  title: string;
  version: number;
  /** De qué protege la vacuna, si se conoce; se explica al tocar su nombre. */
  about: { name: string; text: string } | null;
  /** Lo que se anotó; una nota se muestra completa, no en renglones. */
  rows: { label: string; value: string }[];
  words: string | null;
  /** «Lo registraste tú el 3 de enero de 2026». */
  origin: string;
  /** «Era de otra mascota. Anulado el…»; null si sigue vigente. */
  voided: string | null;
  /** Lo guardado, para corregirlo. */
  values: HealthFormValues;
  documents: DocumentView[];
};

/** Arma lo que muestra la ventana de cada registro. `partyId` es quien mira. */
export function recordViews(
  records: readonly HealthRecord[],
  {
    partyId,
    timeZone,
    documentsOf,
    species,
  }: { partyId: string | null; timeZone: string; documentsOf: (recordId: string) => DocumentView[]; /** `taxa.slug`, para decir de qué protege cada vacuna. */ species?: string },
): RecordView[] {
  const t = getMessages().health;
  const instant = (iso: string) =>
    formatRecordDate(new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone }).format(new Date(iso)), "day", "short");

  return records.map((record) => {
    const { kind } = record;
    const purpose = record.vaccine && species ? vaccinePurpose(species, record.vaccine.name) : null;
    const created = instant(record.createdAt);
    const reason = record.voidReason && t.voidReasons[record.voidReason];
    return {
      id: record.id,
      kind,
      title:
        kind === "note" ? t.detail.noteTitle(formatRecordDate(record.occurredOn, record.precision, "short")) : recordTitle(record),
      version: record.version,
      // Sin repetir lo que incluye: ya va en su renglón.
      about: purpose && record.vaccine ? { name: record.vaccine.name, text: purpose } : null,
      rows: recordRows(record),
      words: kind === "note" ? record.note : null,
      origin: record.createdBy && record.createdBy === partyId ? t.detail.createdByYou(created) : t.detail.createdByOther(created),
      voided:
        reason && record.voidedAt
          ? t.detail.voidedText(record.voidNote ? `${reason}: ${record.voidNote}` : reason, instant(record.voidedAt))
          : null,
      values: valuesFromRecord(record),
      documents: documentsOf(record.id),
    };
  });
}

/** Los datos de un registro, o de una versión anterior. */
export function recordRows({
  kind,
  occurredOn,
  precision,
  vaccine,
  weight,
  visit,
  note,
}: Pick<HealthRecord, "kind" | "occurredOn" | "precision" | "note"> & Pick<HealthRecordVersion, "vaccine" | "weight" | "visit">) {
  const t = getMessages().health;
  const { visits: tv, consults: tc } = getMessages();
  const next = vaccine ? nextDueText(vaccine) : null;
  return [
    { label: kind === "vaccine" ? t.detail.applied : t.detail.date, value: formatRecordDate(occurredOn, precision, "short") },
    vaccine?.parts ? { label: t.detail.includes, value: listParts(vaccine.parts) } : null,
    next ? { label: t.detail.next, value: next } : null,
    vaccine ? { label: t.detail.clinic, value: vaccine.administeredBy ?? t.detail.notRecorded } : null,
    weight ? { label: t.detail.method, value: t.methods[weight.method] } : null,
    ...(visit
      ? [
          { label: tv.form.reason, value: [reasonText(visit.reason), visit.detail].filter(Boolean).join(". ") },
          { label: tc.attendedBy, value: visit.attendedBy ?? t.detail.notRecorded },
          { label: tc.instructions, value: visit.instructions ?? tc.noInstructions },
          ...visit.questions.map(({ question, answer }) => ({ label: question, value: answer || tc.noAnswer })),
        ]
      : []),
    note && kind !== "note" ? { label: t.detail.note, value: note } : null,
  ].filter((row) => row !== null);
}
