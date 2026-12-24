import { addMonthsClamped } from "../celebrations/celebrations";
import { type Age, ageFrom, type CivilDate, type DatePrecision, parseCivilDate } from "./age";

/** Años de vida: «2015 – 2026»; solo uno si es el mismo o si falta el otro. Null si no se sabe ninguno. */
export function lifeYears(birthDate: string | null, deceasedOn: string | null): string | null {
  const years = [...new Set([birthDate, deceasedOn].flatMap((date) => date?.slice(0, 4) ?? []))];
  return years.length > 0 ? years.join(" – ") : null;
}

/** Cuánto vivió, con la menor precisión de sus dos fechas. */
export function lifeSpan(
  birth: { date: string | null; precision: DatePrecision | null },
  death: { date: string | null; precision: DatePrecision | null },
): Age {
  const died = parseCivilDate(death.date);
  if (!died || !birth.precision || !death.precision) return { kind: "unknown" };
  const known = [birth.precision, death.precision];
  const precision = known.includes("year") ? "year" : known.includes("month") ? "month" : "day";
  return ageFrom(parseCivilDate(birth.date), precision, died);
}

/** Años que se cumplen justo hoy desde ese día, o null. Un 29 de febrero se recuerda el 28 si no hay 29. */
export function anniversaryToday(from: CivilDate, today: CivilDate): number | null {
  const years = today.year - from.year;
  if (years < 1) return null;
  const day = addMonthsClamped(from, years * 12);
  return day.month === today.month && day.day === today.day ? years : null;
}
