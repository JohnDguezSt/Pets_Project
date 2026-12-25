import type { DocumentView } from "@/features/documents/views";
import { getMessages, locale } from "@/i18n";
import type { HealthRecord } from "@/server/health";
import { formatRecordDate, recordTitle } from "./format";
import { type HealthFormValues, valuesFromRecord } from "./form-state";

/** Un registro listo para su ventana: textos ya resueltos en el servidor. */
export type RecordView = {
  id: string;
  kind: HealthRecord["kind"];
  title: string;
  version: number;
  rows: { label: string; value: string }[];
  /** «Era de otra mascota. Anulado el…»; null si sigue vigente. */
  voided: string | null;
  /** Lo guardado, para corregirlo. */
  values: HealthFormValues;
  documents: DocumentView[];
};

/** Arma las ventanas de los registros (maqueta de escritorio). `partyId` es quien mira. */
export function recordViews(
  records: readonly HealthRecord[],
  {
    partyId,
    timeZone,
    documentsOf,
  }: { partyId: string | null; timeZone: string; documentsOf: (recordId: string) => DocumentView[] },
): RecordView[] {
  const t = getMessages().health;
  const text = t.detail.window;
  const instant = (iso: string, month: "short" | "long") =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month, year: "numeric", timeZone }).format(new Date(iso));

  return records.map((record) => {
    const { kind, vaccine, weight, note } = record;
    const by = instant(record.createdAt, "short");
    const reason = record.voidReason && t.voidReasons[record.voidReason];
    return {
      id: record.id,
      kind,
      title: recordTitle(record),
      version: record.version,
      rows: [
        {
          label: kind === "vaccine" ? text.applied : t.detail.date,
          value: formatRecordDate(record.occurredOn, record.precision),
        },
        vaccine?.nextDueOn ? { label: text.nextDue, value: formatRecordDate(vaccine.nextDueOn, "day") } : null,
        vaccine ? { label: text.administeredBy, value: vaccine.administeredBy ?? t.detail.notRecorded } : null,
        weight ? { label: t.detail.method, value: t.methods[weight.method] } : null,
        note ? { label: t.detail.note, value: note } : null,
        {
          label: text.by[kind],
          value: record.createdBy && record.createdBy === partyId ? text.you(by) : text.other(by),
        },
      ].filter((row) => row !== null),
      voided:
        reason && record.voidedAt
          ? t.detail.voidedText(
              record.voidNote ? `${reason}: ${record.voidNote}` : reason,
              instant(record.voidedAt, "long"),
            )
          : null,
      values: valuesFromRecord(record),
      documents: documentsOf(record.id),
    };
  });
}
