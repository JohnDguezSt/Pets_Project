import { expect, test } from "@playwright/test";
import type { Mood, Sign } from "../../src/domain/diary/diary";
import { type DayNote, summarize } from "../../src/domain/diary/summary";
import { doneByDay } from "../../src/features/diary/days";

/** Reglas puras de la frase del diario: no necesitan navegador. */
const HOY = "2027-01-01";
const dia = (day: string, mood: Mood | null = "usual", ...signs: Sign[]): DayNote => ({ day, mood, signs });
const estado = (...notes: DayNote[]) => summarize(notes, HOY).status;

test("con pocos días anotados no se afirma nada", () => {
  expect(estado()).toBe("unknown");
  expect(estado(dia(HOY), dia("2026-12-31"))).toBe("unknown");
  // Fuera de la semana no cuenta.
  expect(estado(dia("2026-12-25"), dia("2026-12-24"), dia("2026-12-23"))).toBe("unknown");
});

test("bien, muy bien y algún día raro", () => {
  const buenos = [dia("2026-12-31"), dia("2026-12-30"), dia("2026-12-29")];
  expect(estado(...buenos)).toBe("good");
  expect(estado(dia(HOY, "lively"), ...buenos)).toBe("great");
  expect(estado(...buenos, dia("2026-12-28", "low"))).toBe("some");
  expect(estado(dia(HOY, "low"))).toBe("rough");
});

test("mal: algo en dos de los últimos tres días, y sigue", () => {
  const resumen = summarize([dia(HOY, "off", "vomits"), dia("2026-12-31", "off", "vomits", "eats_less"), dia("2026-12-30", "low", "eats_less")], HOY);
  expect(resumen.status).toBe("bad");
  expect(resumen.concerns).toEqual([
    { key: "vomits", days: 2 },
    { key: "eats_less", days: 2 },
    { key: "low", days: 1 },
  ]);
});

test("dos entradas del mismo día son un solo día, y un día bueno después quita el aviso", () => {
  expect(estado(dia(HOY, "low"), dia(HOY, "off"), dia("2026-12-29"), dia("2026-12-28"))).toBe("some");
  expect(estado(dia(HOY, "usual"), dia("2026-12-31", "low"), dia("2026-12-30", "low"))).toBe("better");
});

test("un paseo marcado a mano no se pierde porque ese día haya comidas", () => {
  const marca = { day: HOY, kind: "walk", name: "", moment: "morning", markedAt: `${HOY}T16:00:00Z` } as const;
  const dias = doneByDay({
    animalId: "a",
    walks: [],
    meals: [{ day: HOY, time: "08:00", food: "Croquetas", portion: "" }],
    chores: [marca],
    pets: [],
    timeZone: "America/Mazatlan",
  });
  expect(dias.get(HOY)?.map((item) => item.type).sort()).toEqual(["meal", "walk"]);
});
