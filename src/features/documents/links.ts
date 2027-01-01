import type { IconName } from "@/design-system/icons";
import type { SelectItem } from "@/design-system/primitives";
import { reasonText } from "@/features/consults/consult-view";
import { formatRecordDate, formatWeight, targetsText } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { AnimalDocument } from "@/server/documents";
import type { HealthRecord } from "@/server/health";
import type { Treatment } from "@/server/treatments";

/** Registro o tratamiento de un documento, para mostrarlo: «Vacuna: Rabia». */
export type DocumentLinkView = { text: string; icon: IconName };

type Linkable = { records: readonly HealthRecord[]; treatments: readonly Treatment[] };

const NOTE_LENGTH = 40;
const icons = { vaccine: "syringe", parasite: "shieldCheck", weight: "weight", note: "stickyNote", visit: "stethoscope" } as const satisfies Record<HealthRecord["kind"], IconName>;

/** Valor del campo «¿De qué registro es?»; también es el parámetro de la dirección. */
export const recordLink = (id: string) => `registro:${id}`;
export const treatmentLink = (id: string) => `tratamiento:${id}`;

export function linkValue(item: Pick<AnimalDocument, "recordId" | "treatmentId">): string {
  if (item.recordId) return recordLink(item.recordId);
  return item.treatmentId ? treatmentLink(item.treatmentId) : "";
}

function recordName(record: HealthRecord): string {
  if (record.vaccine) return record.vaccine.name;
  if (record.parasite) return targetsText(record.parasite.targets);
  if (record.weight) return formatWeight(record.weight);
  if (record.visit) return record.visit.detail ?? reasonText(record.visit.reason);
  const note = (record.note ?? "").replace(/\s+/g, " ");
  return note.length > NOTE_LENGTH ? `${note.slice(0, NOTE_LENGTH).trimEnd()}…` : note;
}

export function linkView(value: string, { records, treatments }: Linkable): DocumentLinkView | null {
  const t = getMessages().documents;
  const treatment = treatments.find((item) => treatmentLink(item.id) === value);
  if (treatment) return { text: t.linkText(getMessages().health.kinds.treatment.label, treatment.medication), icon: "pill" };
  const record = records.find((item) => recordLink(item.id) === value);
  if (!record) return null;
  return { text: t.linkText(getMessages().health.detail.kinds[record.kind], recordName(record)), icon: icons[record.kind] };
}

/** Opciones del campo, por tipo. Lo anulado no se ofrece, salvo que ya sea el del documento. */
export function linkOptions({ records, treatments }: Linkable, current: string): SelectItem[] {
  const t = getMessages().documents.form;
  const recordsOf = (kind: HealthRecord["kind"]) =>
    records
      .filter((item) => item.kind === kind && (item.status !== "voided" || recordLink(item.id) === current))
      .map((item) => ({
        value: recordLink(item.id),
        label: `${recordName(item)} · ${formatRecordDate(item.occurredOn, item.precision, "short")}`,
      }));
  const groups = [
    {
      label: t.linkGroups.treatment,
      options: treatments
        .filter((item) => item.status !== "voided" || treatmentLink(item.id) === current)
        .map((item) => ({
          value: treatmentLink(item.id),
          label: `${item.medication} · ${formatRecordDate(item.startsAtLocal.slice(0, 10), "day", "short")}`,
        })),
    },
    { label: t.linkGroups.visit, options: recordsOf("visit") },
    { label: t.linkGroups.vaccine, options: recordsOf("vaccine") },
    { label: t.linkGroups.parasite, options: recordsOf("parasite") },
    { label: t.linkGroups.note, options: recordsOf("note") },
    { label: t.linkGroups.weight, options: recordsOf("weight") },
  ].filter((group) => group.options.length > 0);
  return groups.length > 0 ? [{ value: "", label: t.linkNone }, ...groups] : [];
}
