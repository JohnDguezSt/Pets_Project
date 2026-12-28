import { getMessages } from "@/i18n";
import type { HealthRecord, VisitDetails } from "@/server/health";

/** Los mismos límites que la base. */
export const MAX_INSTRUCTIONS = 1000;
export const MAX_ANSWER = 500;

export const consultHref = (consult: Pick<HealthRecord, "id" | "animalId">) =>
  `/mis-mascotas/${consult.animalId}/consultas/${consult.id}` as const;

/** «Se siente mal». «Otro» solo no dice nada: «Otro motivo». */
export function reasonText(reason: VisitDetails["reason"]): string {
  const t = getMessages().visits;
  return reason === "other" ? t.otherReason : t.reasons[reason];
}
