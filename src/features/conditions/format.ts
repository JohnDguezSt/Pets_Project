import type { IconName } from "@/design-system/icons";
import { type ConditionKind, splitAlerts } from "@/domain/conditions/conditions";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";

export const conditionIcons: Record<ConditionKind, IconName> = {
  condition: "firstAid",
  allergy: "warning",
  reaction: "syringe",
  surgery: "history",
};

const lower = (text: string) => text.replace(/^./, (letter) => letter.toLocaleLowerCase("es-MX"));
const upper = (text: string) => text.replace(/^./, (letter) => letter.toLocaleUpperCase("es-MX"));

/** Lo que tiene ahora, sus alergias y reacciones, y lo que ya pasó. */
export function groupConditions(conditions: readonly Condition[]) {
  const isPast = (item: Condition) => item.kind === "surgery" || item.resolved;
  return {
    current: conditions.filter((item) => item.kind === "condition" && !item.resolved),
    allergies: conditions.filter((item) => item.kind === "allergy" || item.kind === "reaction"),
    past: conditions.filter(isPast),
  };
}

/** «Desde marzo de 2026» si la tiene ahora; «En 2019» si fue una vez. */
export function sinceText({ kind, resolved, sinceOn, sincePrecision }: Condition): string | null {
  const t = getMessages().conditions;
  if (!sinceOn || !sincePrecision) return null;
  const when = sincePrecision === "year" ? sinceOn.slice(0, 4) : formatRecordDate(sinceOn, sincePrecision);
  if (kind === "condition" && !resolved) return t.since(when);
  return sincePrecision === "day" ? t.onDay(when) : t.inPeriod(when);
}

/** «Desde 2024, lo dijo Dra. Ruiz, toma medicina». */
export function conditionDetail(item: Condition): string {
  const t = getMessages().conditions;
  const said = item.kind !== "condition" || item.suspected ? null : item.veterinarian ? t.saidBy(item.veterinarian) : t.saidByVet;
  return upper([sinceText(item), said, item.onMedication ? t.medication : null].filter(Boolean).join(", "));
}

/** Su nombre, diciendo si es una alergia o una reacción: «Alergia: pollo». */
export function conditionLabel({ kind, name }: Condition): string {
  const t = getMessages().conditions;
  if (kind === "allergy") return t.allergyTo(lower(name));
  return kind === "reaction" ? t.reactionTo(lower(name)) : name;
}

type Alerts = Pick<AnimalDetail, "alerts" | "noConditionsOn">;

/** Lo que hay que tener presente hoy, en una línea: «Epilepsia, Alergia: pollo y 1 más». Null si no hay nada anotado. */
export function conditionsSummary(conditions: readonly Condition[], alerts: string | null): string | null {
  const t = getMessages().conditions;
  const { current, allergies, past } = groupConditions(conditions);
  const names = [
    ...[...current, ...allergies].map(conditionLabel),
    // Lo que falta clasificar también cuenta.
    ...splitAlerts(alerts),
  ];
  if (names.length > 0) return names.slice(0, 2).join(", ") + (names.length > 2 ? t.more(names.length - 2) : "");
  return past.length > 0 ? t.pastOnly(past.length) : null;
}

export type ConditionGroup = { title: string; lines: string[] };

/** Para la ficha del veterinario y los recuerdos: siempre dice algo, y nunca «Ninguna» si nadie lo dijo. */
export function conditionGroups({ alerts, noConditionsOn }: Alerts, conditions: readonly Condition[]): ConditionGroup[] {
  const t = getMessages().conditions;
  const { current, allergies, past } = groupConditions(conditions);
  const line = (item: Condition) => {
    const since = sinceText(item);
    const head = [item.name, item.suspected ? t.unconfirmed : null, since && lower(since)].filter(Boolean).join(", ");
    return item.note ? `${head}. ${item.note}` : head;
  };
  const written = splitAlerts(alerts);
  const groups = [
    { title: t.report.allergies, lines: allergies.map(line) },
    { title: t.report.current, lines: current.map(line) },
    { title: t.report.past, lines: past.map(line) },
    { title: t.title, lines: written },
  ].filter((group) => group.lines.length > 0);
  if (groups.length > 0) return groups;
  return [{ title: t.title, lines: [noConditionsOn ? t.report.none(formatRecordDate(noConditionsOn, "day", "short")) : t.report.missing] }];
}
