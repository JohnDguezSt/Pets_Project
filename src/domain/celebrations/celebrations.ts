import type { CivilDate, DatePrecision } from "../animals/age";

/**
 * Cuándo se festeja a cada animal (maqueta de cumpleaños aprobada, 2026-12-22):
 * - Con día de nacimiento: cada año y, durante su primer año, cada mes
 *   (mamíferos y aves; peces, reptiles y anfibios no).
 * - Solo mes y año: una vez en ese mes, sin festejos mensuales.
 * - Sin nacimiento, o solo el año: el aniversario de su llegada a casa.
 * - Un 29 de febrero o un día 31 se festeja el último día del mes.
 * Nunca se inventa una fecha.
 */
export type MilestoneKind = "birthday" | "month" | "home";
/** Cumplió `number` años (birthday), meses (month) o años en casa (home). */
export type Milestone = { kind: MilestoneKind; number: number };

export type CelebrationFacts = {
  birth: CivilDate | null;
  birthPrecision: DatePrecision | null;
  arrived: CivilDate | null;
  careGroup: string;
  /** Festejar cada mes durante su primer año. */
  monthly: boolean;
};

export type Celebration = {
  milestone: Milestone;
  /** Día del festejo; si solo se sabe el mes, el día 1. */
  date: CivilDate;
  /** Solo se sabe el mes: el festejo dura todo ese mes. */
  wholeMonth: boolean;
  /** 0 = hoy; hasta GRACE_DAYS en Inicio si no se abrió la app. */
  daysAgo: number;
};

/** Días en que Inicio todavía ofrece guardar la foto después del festejo. */
export const GRACE_DAYS = 7;

const NO_MONTHLY = new Set(["peces", "reptiles", "anfibios"]);

/** Especies a las que se les festeja cada mes el primer año. */
export const hasMonthlyCelebrations = (careGroup: string) => !NO_MONTHLY.has(careGroup);

const utc = (date: CivilDate) => Date.UTC(date.year, date.month - 1, date.day);

/** El mismo día, `months` meses después; si ese día no existe, el último del mes. */
export function addMonthsClamped(date: CivilDate, months: number): CivilDate {
  const index = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { year, month, day: Math.min(date.day, last) };
}

/** De qué fecha sale el festejo anual, o null si no hay ninguna que sirva. */
export function yearlyBasis(facts: CelebrationFacts): { kind: "birthday" | "home"; from: CivilDate; wholeMonth: boolean } | null {
  if (facts.birth && facts.birthPrecision && facts.birthPrecision !== "year") {
    return { kind: "birthday", from: facts.birth, wholeMonth: facts.birthPrecision === "month" };
  }
  return facts.arrived ? { kind: "home", from: facts.arrived, wholeMonth: false } : null;
}

/** Fecha de un festejo («3 años» → 22 dic 2026), o null si sus datos ya no la permiten. */
export function milestoneDate(facts: CelebrationFacts, milestone: Milestone): { date: CivilDate; wholeMonth: boolean } | null {
  if (milestone.kind === "home") {
    return facts.arrived ? { date: addMonthsClamped(facts.arrived, milestone.number * 12), wholeMonth: false } : null;
  }
  if (!facts.birth || !facts.birthPrecision || facts.birthPrecision === "year") return null;
  const wholeMonth = facts.birthPrecision === "month";
  if (milestone.kind === "month" && wholeMonth) return null;
  return {
    date: addMonthsClamped(facts.birth, milestone.kind === "month" ? milestone.number : milestone.number * 12),
    wholeMonth,
  };
}

/** Veces completas (cada `step` meses) que ya pasaron desde `from`. */
function elapsed(from: CivilDate, today: CivilDate, step: number): number {
  const months = (today.year - from.year) * 12 + (today.month - from.month);
  const count = Math.floor(months / step);
  return count > 0 && utc(addMonthsClamped(from, count * step)) > utc(today) ? count - 1 : count;
}

/** Años ya cumplidos según el festejo anual (0 si aún no llega el primero). */
export function yearsReached(facts: CelebrationFacts, today: CivilDate): number {
  const basis = yearlyBasis(facts);
  if (!basis) return 0;
  const from = basis.wholeMonth ? { ...basis.from, day: 1 } : basis.from;
  return Math.max(0, elapsed(from, today, 12));
}

/** Meses ya cumplidos, con día de nacimiento conocido y especie que los festeja; si no, null. */
export function monthsReached(facts: CelebrationFacts, today: CivilDate): number | null {
  if (!facts.birth || facts.birthPrecision !== "day" || !hasMonthlyCelebrations(facts.careGroup)) return null;
  return Math.max(0, elapsed(facts.birth, today, 1));
}

/** El festejo vigente de un animal (hoy, este mes o hace pocos días), o null. */
export function celebrationFor(facts: CelebrationFacts, today: CivilDate): Celebration | null {
  const recent = (milestone: Milestone): Celebration | null => {
    const when = milestoneDate(facts, milestone);
    if (!when || milestone.number < 1) return null;
    if (when.wholeMonth) {
      const current = when.date.year === today.year && when.date.month === today.month;
      return current ? { milestone, date: when.date, wholeMonth: true, daysAgo: 0 } : null;
    }
    const daysAgo = Math.round((utc(today) - utc(when.date)) / 86_400_000);
    return daysAgo >= 0 && daysAgo <= GRACE_DAYS ? { milestone, date: when.date, wholeMonth: false, daysAgo } : null;
  };

  const basis = yearlyBasis(facts);
  const yearly = basis ? recent({ kind: basis.kind, number: yearsReached(facts, today) }) : null;
  if (yearly) return yearly;

  const months = facts.monthly ? monthsReached(facts, today) : null;
  return months && months < 12 ? recent({ kind: "month", number: months }) : null;
}

/** Fotos que caben en un festejo (mismo límite que la base). */
export const MAX_MILESTONE_PHOTOS = 10;
/** Fotos que se guardan de una sola vez. */
export const MAX_BATCH_PHOTOS = 10;

/** Texto corto y estable de un festejo («birthday-3»), para direcciones y claves. */
export const milestoneSlug = (milestone: Milestone) => `${milestone.kind}-${milestone.number}`;

/** Lee «birthday-3»; null si no es un festejo posible (mismos límites que la base). */
export function parseMilestone(value: unknown): Milestone | null {
  const match = typeof value === "string" ? /^(birthday|month|home)-([1-9]\d{0,2})$/.exec(value) : null;
  if (!match) return null;
  const milestone = { kind: match[1] as MilestoneKind, number: Number(match[2]) };
  return milestone.number <= (milestone.kind === "month" ? 11 : 150) ? milestone : null;
}
