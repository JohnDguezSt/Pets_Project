import type { IconName } from "@/design-system/icons";
import type { Flower } from "@/domain/animals/altar";
import type { Them } from "./them";

/** Cuántos caben en una sola repisa grande, con sus palabras. */
export const SHELF_MAX = 3;
/** Desde cuántos se ordenan por año y hay buscador. */
export const MANY_FROM = 9;

/** Los dos espacios de «Recuerdos». */
export type Room = "remembered" | "adopted";

/** Quien falleció, listo para ponerse en la repisa. */
export type Remembered = {
  id: string;
  name: string;
  icon: IconName;
  photo: string | null;
  photoLarge: string | null;
  /** «2012 – 2025» */
  years: string | null;
  /** Año en que falleció; null si no se guardó la fecha. */
  year: string | null;
  /** «Vivió 13 años» */
  lived: string | null;
  words: string | null;
  /** Solo si se le puso un altar con velas (es opcional). */
  candles: { count: number; lit: boolean } | null;
  /** Las flores que eligió para su altar. */
  flowers: Flower | null;
};

/** Quien fue adoptado. */
export type Adopted = {
  id: string;
  name: string;
  icon: IconName;
  photo: string | null;
  photoLarge: string | null;
  them: Them;
  /** «nov 2026», para su sello */
  since: string | null;
  /** «12 de noviembre de 2026» */
  sinceDay: string | null;
  year: string | null;
};

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es-MX")
    .trim();

/** Por nombre, sin distinguir acentos ni mayúsculas. */
export const byName = <T extends { name: string }>(items: readonly T[], query: string): T[] => {
  const wanted = fold(query);
  return items.filter((item) => fold(item.name).includes(wanted));
};

/** Agrupa por año, del más reciente al más antiguo; sin fecha, al final. */
export function byYear<T extends { year: string | null }>(items: readonly T[]): { year: string | null; items: T[] }[] {
  const years = [...new Set(items.map((item) => item.year))].sort((a, b) => (b ?? "").localeCompare(a ?? ""));
  return years.map((year) => ({ year, items: items.filter((item) => item.year === year) }));
}
