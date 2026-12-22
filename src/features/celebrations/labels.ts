import type { Milestone } from "@/domain/celebrations/celebrations";
import { getMessages } from "@/i18n";

/** «3 años», «5 meses» o «3 años en casa». */
export function milestoneLabel({ kind, number }: Milestone): string {
  const t = getMessages().celebrations;
  if (kind === "month") return t.months(number);
  return kind === "home" ? t.atHome(t.years(number)) : t.years(number);
}
