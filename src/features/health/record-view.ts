import type { IconName } from "@/design-system/icons";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import type { DocumentView } from "@/features/documents/views";
import { vaccinePurpose } from "@/domain/vaccines/purpose";
import { listParts } from "@/domain/vaccines/suggest";
import { getMessages } from "@/i18n";
import type { HealthRecord, HealthRecordVersion } from "@/server/health";
import { formatRecordDate, formatUntil, givenText, nextDueOf, nextDueText, targetsText, windowTitle } from "./format";
import { reasonText } from "@/features/consults/consult-view";
import { type HealthFormValues, valuesFromRecord } from "./form-state";

/** `big`: ya va aparte y en grande en el detalle. */
export type RecordRow = { label: string; value: string; icon: IconName; big?: boolean };

/** Un registro listo para su ventana: textos ya resueltos en el servidor. */
export type RecordView = {
  id: string;
  kind: HealthRecord["kind"];
  title: string;
  version: number;
  /** De qué protege la vacuna, si se conoce; se explica al tocar su nombre. */
  about: { name: string; text: string } | null;
  /** Lo que se anotó; una nota se muestra completa, no en renglones. */
  rows: RecordRow[];
  /** Cuándo le toca otra vez; `past` si ese día ya pasó. */
  next: { date: string; note: string | null; past: boolean } | null;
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

  const today = toIsoDate(todayIn(timeZone));

  return records.map((record) => {
    const { kind } = record;
    const first = nextDueOf(record);
    const due = first?.nextDueOn;
    /** De lo que protege, si no todo toca ese día. */
    const sooner = record.parasite?.targets.filter((item) => item.nextDueOn === due);
    const which = due && sooner && sooner.length < record.parasite!.targets.length ? targetsText(sooner) : null;
    const until = due && due >= today ? formatUntil(due, today) : null;
    const purpose = record.vaccine && species ? vaccinePurpose(species, record.vaccine.name) : null;
    const created = instant(record.createdAt);
    const reason = record.voidReason && t.voidReasons[record.voidReason];
    return {
      id: record.id,
      kind,
      title:
        kind === "note" ? t.detail.noteTitle(formatRecordDate(record.occurredOn, record.precision, "short")) : windowTitle(record),
      version: record.version,
      // Sin repetir lo que incluye: ya va en su renglón.
      about: purpose && record.vaccine ? { name: record.vaccine.name, text: purpose } : null,
      rows: recordRows(record),
      next: due
        ? {
            date: formatRecordDate(due, "day", "short"),
            note: [which, until && until.charAt(0).toUpperCase() + until.slice(1), first?.nextDueSuggested && t.detail.suggested].filter(Boolean).join(". ") || null,
            past: due < today,
          }
        : null,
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
  parasite,
  note,
}: Pick<HealthRecord, "kind" | "occurredOn" | "precision" | "note"> & Pick<HealthRecordVersion, "vaccine" | "weight" | "visit" | "parasite">): RecordRow[] {
  const t = getMessages().health;
  const { visits: tv, consults: tc } = getMessages();
  const next = vaccine ? nextDueText(vaccine) : null;
  const rows: (RecordRow | null)[] = [
    { icon: "calendar", label: kind === "vaccine" ? t.detail.applied : kind === "parasite" ? t.detail.givenOn : t.detail.date, value: formatRecordDate(occurredOn, precision, "short") },
    vaccine?.parts ? { icon: "listChecks", label: t.detail.includes, value: listParts(vaccine.parts) } : null,
    next ? { icon: "calendarCheck", label: t.detail.next, value: next, big: true } : null,
    vaccine ? { icon: "stethoscope", label: t.detail.clinic, value: vaccine.administeredBy ?? t.detail.notRecorded } : null,
    ...(parasite
      ? [
          { icon: "pill" as const, label: t.detail.product, value: givenText(parasite) },
          parasite.lasts ? { icon: "clock" as const, label: t.detail.lasts, value: t.parasites.lastsNames[parasite.lasts] } : null,
          ...parasite.targets.map((item) => {
            const date = nextDueText(item);
            return { icon: "shieldCheck" as const, label: targetsText([item]), value: date ? t.detail.nextOn(date) : t.detail.noNext };
          }),
        ]
      : []),
    weight ? { icon: "weight", label: t.detail.method, value: t.methods[weight.method] } : null,
    ...(visit
      ? [
          { icon: "firstAid" as const, label: tv.form.reason, value: [reasonText(visit.reason), visit.detail].filter(Boolean).join(". ") },
          { icon: "stethoscope" as const, label: tc.attendedBy, value: visit.attendedBy ?? t.detail.notRecorded },
          { icon: "pencil" as const, label: tc.instructions, value: visit.instructions ?? tc.noInstructions },
          ...visit.questions.map(({ question, answer }) => ({ icon: "circleHelp" as const, label: question, value: answer || tc.noAnswer })),
        ]
      : []),
    note && kind !== "note" ? { icon: "pencil", label: t.detail.note, value: note } : null,
  ];
  return rows.filter((row) => row !== null);
}
