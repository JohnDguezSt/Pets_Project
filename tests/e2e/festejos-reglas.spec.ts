import { expect, test } from "@playwright/test";
import { type DatePrecision, parseCivilDate, toIsoDate } from "../../src/domain/animals/age";
import {
  type CelebrationFacts,
  celebrationFor,
  milestoneSlug,
  monthsReached,
  parseMilestone,
  yearsReached,
} from "../../src/domain/celebrations/celebrations";

/** Reglas puras de cuándo se festeja: no necesitan navegador. */
const datos = (
  nacimiento: string | null,
  precision: DatePrecision | null,
  extra: Partial<Omit<CelebrationFacts, "arrived">> & { llegada?: string } = {},
): CelebrationFacts => ({
  birth: parseCivilDate(nacimiento),
  birthPrecision: precision,
  arrived: parseCivilDate(extra.llegada),
  careGroup: extra.careGroup ?? "perros",
  monthly: extra.monthly ?? true,
});

const festejo = (facts: CelebrationFacts, hoy: string) => {
  const result = celebrationFor(facts, parseCivilDate(hoy)!);
  return result ? `${milestoneSlug(result.milestone)} hace ${result.daysAgo}${result.wholeMonth ? " (mes)" : ""}` : null;
};

test.describe("cuándo se festeja", () => {
  const max = datos("2023-12-22", "day");
  const cachorro = datos("2026-07-22", "day");
  const casos: [string, CelebrationFacts, string, string | null][] = [
    ["el día de su cumpleaños", max, "2026-12-22", "birthday-3 hace 0"],
    ["hasta 7 días después", max, "2026-12-29", "birthday-3 hace 7"],
    ["al octavo día ya no", max, "2026-12-30", null],
    ["la víspera todavía no", max, "2026-12-21", null],
    ["la gracia cruza el año", max, "2026-12-28", "birthday-3 hace 6"],
    ["gracia de diciembre en enero", datos("2023-12-30", "day"), "2027-01-02", "birthday-3 hace 3"],
    ["cada mes el primer año", cachorro, "2026-12-22", "month-5 hace 0"],
    ["al año es cumpleaños, no mes 12", cachorro, "2027-07-22", "birthday-1 hace 0"],
    ["después del año ya no hay meses", cachorro, "2027-08-22", null],
    ["el día que nace no se festeja", cachorro, "2026-07-22", null],
    ["festejo mensual apagado", datos("2026-07-22", "day", { monthly: false }), "2026-12-22", null],
    ["un pez no festeja cada mes", datos("2026-07-22", "day", { careGroup: "peces" }), "2026-12-22", null],
    ["un reptil sí festeja su año", datos("2025-12-22", "day", { careGroup: "reptiles" }), "2026-12-22", "birthday-1 hace 0"],
    ["solo mes: todo ese mes", datos("2023-12-01", "month"), "2026-12-30", "birthday-3 hace 0 (mes)"],
    ["solo mes: al terminar, nada", datos("2023-12-01", "month"), "2027-01-02", null],
    ["solo mes: sin festejo mensual", datos("2026-07-01", "month"), "2026-12-01", null],
    ["solo año: no se inventa un día", datos("2023-01-01", "year"), "2026-01-01", null],
    ["sin fechas, nada", datos(null, null), "2026-12-22", null],
    ["aniversario en casa", datos(null, null, { careGroup: "peces", llegada: "2023-12-22" }), "2026-12-22", "home-3 hace 0"],
    ["solo año y llegada: aniversario", datos("2020-01-01", "year", { llegada: "2023-12-22" }), "2026-12-22", "home-3 hace 0"],
    ["con nacimiento, manda el cumpleaños", datos("2023-05-01", "day", { llegada: "2023-12-22" }), "2026-12-22", null],
    ["29 de febrero: el 28", datos("2024-02-29", "day"), "2025-02-28", "birthday-1 hace 0"],
    ["29 de febrero en bisiesto: el 29", datos("2024-02-29", "day"), "2028-02-28", null],
    ["día 31: último día del mes", datos("2026-01-31", "day"), "2026-04-30", "month-3 hace 0"],
  ];
  for (const [nombre, facts, hoy, esperado] of casos) {
    test(nombre, () => expect(festejo(facts, hoy)).toBe(esperado));
  }

  test("años y meses cumplidos para la galería", () => {
    const hoy = parseCivilDate("2026-12-21")!;
    expect(yearsReached(max, hoy)).toBe(2);
    expect(yearsReached(datos("2023-12-01", "month"), hoy)).toBe(3);
    expect(monthsReached(cachorro, hoy)).toBe(4);
    expect(monthsReached(datos("2026-07-22", "day", { careGroup: "peces" }), hoy)).toBeNull();
    expect(toIsoDate(hoy)).toBe("2026-12-21");
  });

  test("el festejo de la dirección se valida", () => {
    expect(parseMilestone("birthday-3")).toEqual({ kind: "birthday", number: 3 });
    for (const malo of ["month-12", "birthday-0", "birthday-151", "otro-1", "birthday-3x", undefined, ["home-1"]]) {
      expect(parseMilestone(malo)).toBeNull();
    }
  });
});
