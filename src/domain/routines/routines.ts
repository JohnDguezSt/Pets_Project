import { daysBetween } from "@/domain/animals/age";
import { MEALS, type Meal, mealOf } from "@/domain/feeding/feeding";

/** Lo que se hace: el dibujo lo reconoce por su clave; «otra» lleva nombre. La base acepta claves nuevas sin tocarla. */
export const ROUTINE_KINDS = ["walk", "bath", "brush", "nails", "teeth", "litter", "home", "water", "hooves", "play", "other"] as const;
export type RoutineKind = (typeof ROUTINE_KINDS)[number];
export const routineKind = (value: string): RoutineKind => ROUTINE_KINDS.find((kind) => kind === value) ?? "other";

export const ROUTINE_NAME_MAX = 60;
export const ROUTINE_PETS_MAX = 20;
export const EVERY_MAX = 365;

/** Lo típico de cada grupo de cuidado, en el orden en que se ofrece: a un pez no se le saca a pasear. */
const byGroup: Record<string, readonly RoutineKind[]> = {
  perros: ["walk", "bath", "brush", "nails", "teeth", "other"],
  gatos: ["litter", "play", "brush", "nails", "teeth", "other"],
  pequenos_mamiferos: ["home", "play", "brush", "nails", "water", "other"],
  aves: ["home", "water", "play", "other"],
  reptiles: ["home", "water", "other"],
  anfibios: ["home", "water", "other"],
  peces: ["water", "home", "other"],
  equinos: ["walk", "hooves", "brush", "bath", "home", "other"],
  granja: ["home", "water", "brush", "hooves", "other"],
};
export const routinesFor = (careGroup: string): readonly RoutineKind[] => byGroup[careGroup] ?? ["home", "water", "brush", "other"];
/** Lo demás, en «Ver más»: también hay gatos y conejos que pasean. */
export const moreRoutinesFor = (careGroup: string): readonly RoutineKind[] => ROUTINE_KINDS.filter((kind) => !routinesFor(careGroup).includes(kind));

export type RoutineUnit = "day" | "week" | "month";
export const ROUTINE_UNITS: readonly RoutineUnit[] = ["day", "week", "month"];

/** Cada cuándo. Los días van de 1 (lunes) a 7 (domingo). */
export type Rhythm =
  | { schedule: "daily" }
  | { schedule: "weekdays"; weekdays: readonly number[] }
  | { schedule: "every"; count: number; unit: RoutineUnit };

const weekly = { schedule: "every", count: 1, unit: "week" } as const;
const monthly = { schedule: "every", count: 4, unit: "week" } as const;
/** Con lo que empieza la frase, para cambiarlo de un toque. No es una recomendación. */
const usual: Record<RoutineKind, Rhythm> = {
  walk: { schedule: "daily" },
  play: { schedule: "daily" },
  litter: { schedule: "daily" },
  water: weekly,
  home: weekly,
  brush: weekly,
  teeth: weekly,
  hooves: weekly,
  other: weekly,
  bath: monthly,
  nails: monthly,
};
export const usualRhythm = (kind: RoutineKind): Rhythm => usual[kind];

export type Plan = {
  rhythm: Rhythm;
  /** Día de la primera o, si se corrigió, de la siguiente. */
  startsOn: string;
  /** Último día que se hizo. */
  lastDoneOn: string | null;
  /** Se hizo después de guardarla: desde ahí se cuenta, aunque se haya adelantado a la primera. */
  doneSinceSaved: boolean;
  /** El último día le faltó algún momento: si es hoy, todavía toca. */
  partial?: boolean;
};

/** Mañana, tarde o noche, como las comidas; «day» es el día completo. */
export type Moment = Meal | "day";
export const TIMES_MAX = MEALS.length;
/** Los momentos de sus horas. Con uno o ninguno, se marca el día completo. */
export const momentsOf = (times: readonly string[]): Meal[] => {
  const own = times.map(mealOf);
  return own.length > 1 ? MEALS.filter((moment) => own.includes(moment)) : [];
};
export const momentOf = (value: string): Moment => MEALS.find((moment) => moment === value) ?? "day";

const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
/** De 1 (lunes) a 7 (domingo). */
export const weekdayOf = (iso: string) => new Date(iso).getUTCDay() || 7;

/** Un mes después del 31 de enero es el último día de febrero. */
export function addRhythm(iso: string, count: number, unit: RoutineUnit): string {
  if (unit !== "month") return shift(iso, unit === "week" ? count * 7 : count);
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + count, Math.min(day, last))).toISOString().slice(0, 10);
}

const later = (a: string, b: string) => (a > b ? a : b);

/** El día que toca. Nunca es uno que ya pasó: lo que no se hizo ayer, toca hoy. */
export function nextDay({ rhythm, startsOn, lastDoneOn, doneSinceSaved, partial }: Plan, today: string): string {
  const from = later(startsOn, lastDoneOn && lastDoneOn >= today && !partial ? shift(lastDoneOn, 1) : today);
  if (rhythm.schedule === "daily") return from;
  if (rhythm.schedule === "weekdays") {
    for (let days = 0; days < 7; days++) if (rhythm.weekdays.includes(weekdayOf(shift(from, days)))) return shift(from, days);
    return from;
  }
  const counted = lastDoneOn !== null && (doneSinceSaved || startsOn <= lastDoneOn);
  return later(counted ? addRhythm(lastDoneOn, rhythm.count, rhythm.unit) : startsOn, today);
}

export type Turn = {
  next: string;
  /** Días que faltan; 0 es hoy. */
  days: number;
  /** Ya se hizo hoy. */
  done: boolean;
  /** Cuánto lleva del camino a la siguiente, de 0 a 1. */
  progress: number;
};

export function turnOf(plan: Plan & { savedOn: string }, today: string): Turn {
  const next = nextDay(plan, today);
  const days = daysBetween(today, next);
  const start = plan.lastDoneOn ?? (plan.savedOn < next ? plan.savedOn : today);
  const span = Math.max(1, daysBetween(start, next));
  return { next, days, done: plan.lastDoneOn !== null && plan.lastDoneOn >= today && !plan.partial, progress: days === 0 ? 0 : Math.min(1, Math.max(0, 1 - days / span)) };
}

/** Como lo guarda la base. */
export const rhythmOf = (row: { schedule: Rhythm["schedule"]; weekdays: number[] | null; every_count: number | null; every_unit: RoutineUnit | null }): Rhythm =>
  row.schedule === "weekdays"
    ? { schedule: "weekdays", weekdays: (row.weekdays ?? []).toSorted((a, b) => a - b) }
    : row.schedule === "every"
      ? { schedule: "every", count: row.every_count ?? 1, unit: row.every_unit ?? "week" }
      : { schedule: "daily" };
