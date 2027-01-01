import type { Mood, Sign } from "./diary";

/** Cuántos días mira la frase del diario, contando hoy. */
export const SUMMARY_DAYS = 7;
/** Con menos días anotados no se afirma que ha estado bien. */
const ENOUGH = 3;
/** Lo de estos días (hoy y dos antes) es lo que puede pedir al veterinario. */
const RECENT = 3;

export type DayNote = { day: string; mood: Mood | null; signs: readonly Sign[] };
/** Lo que se le notó y en cuántos días de la semana. «low» es decaimiento o «algo le pasa» sin más señas. */
export type Concern = { key: Sign | "low"; days: number };
export type Status = "unknown" | "great" | "good" | "rough" | "some" | "better" | "bad";
export type Summary = { status: Status; concerns: Concern[] };

const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);

const noticed = ({ mood, signs }: DayNote): (Sign | "low")[] => [...signs, ...(mood === "low" || (mood === "off" && signs.length === 0) ? (["low"] as const) : [])];

/**
 * Cómo ha estado, según lo anotado. No es un diagnóstico. «bad» (y con él el
 * aviso de veterinario) exige que se le haya notado algo en dos días de los
 * últimos tres y que lo último anotado no sea ya un día bueno.
 */
export function summarize(notes: readonly DayNote[], today: string): Summary {
  const from = shift(today, 1 - SUMMARY_DAYS);
  /** Por día: todo lo que se notó en sus entradas. */
  const days = new Map<string, { found: Set<Sign | "low">; lively: boolean }>();
  for (const note of notes) {
    if (note.day < from || note.day > today || (!note.mood && note.signs.length === 0)) continue;
    const day = days.get(note.day) ?? { found: new Set(), lively: false };
    for (const key of noticed(note)) day.found.add(key);
    day.lively ||= note.mood === "lively";
    days.set(note.day, day);
  }
  const ordered = [...days].toSorted(([a], [b]) => b.localeCompare(a));
  const bad = ordered.filter(([, day]) => day.found.size > 0);
  const recentFrom = shift(today, 1 - RECENT);
  const recent = bad.filter(([day]) => day >= recentFrom);
  const latestBad = (ordered[0]?.[1].found.size ?? 0) > 0;

  if (recent.length >= 2 && latestBad) {
    const keys = new Set(recent.flatMap(([, day]) => [...day.found]));
    const concerns = [...keys]
      .map((key) => ({ key, days: bad.filter(([, day]) => day.found.has(key)).length }))
      .toSorted((a, b) => b.days - a.days);
    return { status: "bad", concerns };
  }
  const status: Status =
    bad.length >= 2 && !latestBad
      ? "better"
      : bad.length > 0
        ? bad.length === ordered.length
          ? "rough"
          : "some"
        : ordered.length < ENOUGH
          ? "unknown"
          : ordered.some(([, day]) => day.lively)
            ? "great"
            : "good";
  return { status, concerns: [] };
}
