import { expect, test } from "@playwright/test";
import { newerDose, type ParasiteFacts, parasiteWarnings, suggestParasite, targetsOf } from "../../src/domain/parasites/parasites";
import { carePet } from "../../src/features/care/care-pet";
import { buildReminders } from "../../src/features/agenda/reminders";

/** Reglas puras de desparasitar: no necesitan navegador. */
const DIA = "2026-12-31";
const caso = (species: string, ageDays: number | null = 1500, indoors = false): ParasiteFacts => ({ species, ageDays, indoors });
const lombrices = (facts: ParasiteFacts) => {
  const { date, reason } = suggestParasite(facts, "worms", DIA, null);
  return [date, reason];
};

test("lombrices: según especie, edad y si sale de casa", () => {
  expect(lombrices(caso("perro", 42))).toEqual(["2027-01-14", "baby"]);
  expect(lombrices(caso("gato", 120))).toEqual(["2027-01-31", "young"]);
  expect(lombrices(caso("perro"))).toEqual(["2027-03-31", "adult"]);
  // Sin saber su edad cuenta como adulto.
  expect(lombrices(caso("gato", null))).toEqual(["2027-03-31", "adult"]);
  expect(lombrices(caso("gato", 1500, true))).toEqual(["2027-06-30", "indoors"]);
  // De cachorro no importa si sale.
  expect(lombrices(caso("gato", 120, true))[1]).toBe("young");
  expect(lombrices(caso("caballo"))).toEqual(["2027-06-30", "horse"]);
  expect(lombrices(caso("caballo", 90))).toEqual([null, "foal"]);
  for (const especie of ["conejo", "canario"]) expect(lombrices(caso(especie))).toEqual([null, "exam"]);
  for (const especie of ["hamster", "iguana", "pez", "huron"]) expect(lombrices(caso(especie))).toEqual([null, "vet"]);
});

test("pulgas y garrapatas: lo que dure el producto; lo del corazón, cada mes", () => {
  const pulgas = (species: string, lasts: Parameters<typeof suggestParasite>[3]) => suggestParasite(caso(species), "fleas_ticks", DIA, lasts).date;
  expect(pulgas("perro", "m1")).toBe("2027-01-31");
  expect(pulgas("perro", "w12")).toBe("2027-03-25");
  expect(pulgas("gato", "m8")).toBe("2027-08-31");
  expect(pulgas("perro", null)).toBeNull();
  expect(pulgas("conejo", "m1")).toBeNull();
  expect(suggestParasite(caso("huron"), "heartworm", DIA, null).date).toBe("2027-01-31");
});

test("contra qué, por especie, y los avisos de seguridad con su fuente", () => {
  expect(targetsOf("perro")).toHaveLength(3);
  expect(targetsOf("conejo")).toEqual(["worms", "fleas_ticks"]);
  expect(targetsOf("betta")).toEqual(["worms"]);
  const avisos = (species: string, ageDays: number | null = 1500) => parasiteWarnings({ species, ageDays }, ["fleas_ticks"]);
  expect(avisos("gato")).toMatchObject([{ key: "permethrin", source: { url: expect.stringMatching(/^https:/) } }]);
  expect(avisos("conejo").map(({ key }) => key)).toEqual(["fipronil"]);
  expect(avisos("perro")).toEqual([]);
  expect(avisos("perro", 60).map(({ key }) => key)).toEqual(["age"]);
  expect(avisos("hamster", null).map(({ key }) => key)).toEqual(["species"]);
  expect(parasiteWarnings({ species: "gato", ageDays: 60 }, ["worms"])).toEqual([]);
});

const dosis = (id: string, on: string, targets: [("worms" | "fleas_ticks" | "heartworm"), string | null][]) => ({
  id,
  animalId: "a",
  kind: "parasite" as const,
  occurredOn: on,
  status: "active" as const,
  parasite: { form: "tablet" as const, product: null, lasts: null, targets: targets.map(([target, nextDueOn]) => ({ target, nextDueOn, nextDueSuggested: true })) },
});
type Registros = Parameters<typeof buildReminders>[0]["records"];

test("una más reciente deja sin fecha a la anterior, solo de lo mismo", () => {
  const dadas = [{ id: "n", on: "2026-12-20", targets: [{ target: "worms" as const, nextDueOn: null, nextDueSuggested: false }] }];
  expect(newerDose(dadas, "worms", "2026-11-01")).toBe("2026-12-20");
  expect(newerDose(dadas, "fleas_ticks", "2026-11-01")).toBeNull();
  expect(newerDose(dadas, "worms", "2026-11-01", "n")).toBeNull();
});

test("avisos: junta lo que toca el mismo día y cuenta solo lo último de cada cosa", () => {
  const avisos = (records: unknown[], vaccines = new Map()) =>
    buildReminders({
      now: new Date("2026-12-31T18:00:00Z"),
      today: DIA,
      timeZone: "America/Mazatlan",
      animals: [{ id: "a", name: "Zeus", photoUrl: null, canMark: true }],
      doses: [],
      visits: [],
      records: records as Registros,
      states: { doses: new Map(), vaccines, visits: new Map() },
    } as unknown as Parameters<typeof buildReminders>[0])
      .filter((item) => item.kind === "parasite" && item.state === "pending")
      .map((item) => [item.title, item.days]);
  const juntas = dosis("1", "2026-12-01", [["worms", "2027-01-01"], ["fleas_ticks", "2027-01-01"], ["heartworm", "2027-01-05"]]);
  expect(avisos([juntas])).toEqual([
    ["Lombrices, pulgas y garrapatas", 1],
    ["Gusano del corazón", 5],
  ]);
  // Después se le dio solo para pulgas, sin fecha: lo demás sigue.
  expect(avisos([dosis("2", "2026-12-20", [["fleas_ticks", null]]), juntas])).toEqual([
    ["Lombrices", 1],
    ["Gusano del corazón", 5],
  ]);
  // Quitar el aviso de una cosa no toca la otra.
  const quitado = { dueOn: "2027-01-01", dismissed: true, archived: false, read: true, snoozedUntil: null };
  expect(avisos([juntas], new Map([["1:worms", quitado]]))[0]).toEqual(["Pulgas y garrapatas", 1]);
});

test("el preventivo del corazón se pregunta solo si no hay uno anotado", () => {
  const animal = { speciesSlug: "perro", breed: "", sex: "male", sterilized: null, birthDate: null, birthDatePrecision: null } as unknown as Parameters<typeof carePet>[0];
  const conDosis = (records: unknown[]) => carePet(animal, records as Parameters<typeof carePet>[1], []).heartwormGiven;
  expect(conDosis([])).toBe(false);
  expect(conDosis([dosis("1", DIA, [["heartworm", null]])])).toBe(true);
});
