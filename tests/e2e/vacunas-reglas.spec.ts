import { expect, test } from "@playwright/test";
import { vaccinePurpose } from "../../src/domain/vaccines/purpose";
import { vaccineSchedule } from "../../src/domain/vaccines/schedule";
import { findVaccineRule, suggestNextVaccine, type VaccineAnswers, type VaccinePet } from "../../src/domain/vaccines/suggest";

/** Reglas puras de la próxima fecha sugerida: no necesitan navegador. */
const HOY = "2026-12-26";
const adulto: VaccinePet = { species: "perro", birthDate: "2021-05-10", birthPrecision: "day", applied: [] };
const cachorra: VaccinePet = { species: "perro", birthDate: "2026-09-15", birthPrecision: "day", applied: [] };
const sugerir = (pet: VaccinePet, answers: VaccineAnswers, ignore?: string) => suggestNextVaccine(pet, answers, HOY, ignore);

test("la lista: cada nombre reconoce su regla, y sus opciones incluyen la frecuencia normal", () => {
  for (const [species, rules] of Object.entries(vaccineSchedule))
    for (const rule of rules) {
      for (const name of rule.names) expect(findVaccineRule(species, name), `${species}: ${name}`).toBe(rule);
      if (rule.options) expect(rule.options).toContain(rule.every);
      expect(rule.source.url).toMatch(/^https:\/\//);
    }
});

test("reconoce como se escribe en la cartilla, y solo en su especie", () => {
  expect(findVaccineRule("perro", "SÉXTUPLE canina")?.names).toEqual(["Múltiple"]);
  expect(findVaccineRule("perro", "antirrábica")?.names).toEqual(["Rabia"]);
  expect(findVaccineRule("perro", "Giardia")).toBeNull();
  expect(findVaccineRule("conejo", "Rabia")).toBeNull();
});

test("cada vacuna de la lista dice para qué sirve; una escrita a mano que no conocemos, no", () => {
  for (const [species, rules] of Object.entries(vaccineSchedule))
    for (const name of rules.flatMap((rule) => rule.names)) {
      const text = vaccinePurpose(species, name);
      expect(text, `${species}: ${name}`).toMatch(/^Protege contra .+\.$/);
      expect(text!.length, name).toBeLessThan(120);
    }
  expect(vaccinePurpose("perro", "Leptospirosis")).toContain("agua u orina");
  expect(vaccinePurpose("perro", "SÉXTUPLE", ["distemper", "parvovirus", "lepto"])).toBe(
    "Protege contra varias enfermedades a la vez: moquillo, parvovirus y leptospirosis.",
  );
  expect(vaccinePurpose("perro", "Moquillo y parvovirus")).toContain("varias");
  expect(vaccinePurpose("perro", "Giardia")).toBeNull();
  expect(vaccinePurpose("conejo", "Rabia")).toBeNull();
});

test("sin lo necesario no hay fecha: dice qué falta", () => {
  expect(sugerir(adulto, { name: "ra", applied: "2026-12-20" })).toMatchObject({ kind: "none" });
  expect(sugerir(adulto, { name: "Múl", applied: "2026-12-20" })).toMatchObject({ kind: "none" });
  expect(sugerir(adulto, { name: "Giardia", applied: "2026-12-20" })).toMatchObject({ kind: "unknown" });
  expect(sugerir({ ...adulto, species: "conejo" }, { name: "Mixomatosis", applied: "2026-12-20" })).toMatchObject({ kind: "unknown" });
  expect(sugerir(adulto, { name: "Rabia", applied: "" })).toMatchObject({ kind: "needsDate" });
  expect(sugerir(adulto, { name: "Rabia", applied: "2026" })).toMatchObject({ kind: "needsMonth" });
});

test("rabia: cada año, y antes de los 3 meses otra al cumplirlos", () => {
  expect(sugerir(adulto, { name: "Rabia", applied: "2026-12-20" })).toMatchObject({ kind: "date", date: "2027-12-20", reason: "booster", every: 1 });
  expect(sugerir({ ...cachorra, birthDate: "2026-11-01" }, { name: "Rabia", applied: "2026-12-15" })).toMatchObject({ date: "2027-02-01", reason: "atMonths" });
  expect(sugerir({ ...cachorra, birthDate: "2026-11-30" }, { name: "Rabia", applied: "2026-12-26" })).toMatchObject({ date: "2027-02-28" });
  expect(sugerir(cachorra, { name: "Rabia", applied: "2026-12-20" })).toMatchObject({ date: "2027-12-20", reason: "booster" });
});

test("solo el mes: la fecha es aproximada", () => {
  expect(sugerir(adulto, { name: "Bordetella", applied: "2026-08" })).toMatchObject({ kind: "date", date: "2027-08-01", approximate: true });
});

test("29 de febrero: el refuerzo cae el 28 si ese año no es bisiesto", () => {
  expect(suggestNextVaccine(adulto, { name: "Rabia", applied: "2024-02-29" }, "2024-03-01")).toMatchObject({ date: "2025-02-28" });
});

test("cachorros: otra dosis en 3 semanas, sin preguntar", () => {
  expect(sugerir(cachorra, { name: "Múltiple", applied: "2026-12-20" })).toMatchObject({ date: "2027-01-10", reason: "young" });
});

test("si edad e historial no bastan, pregunta si es la primera", () => {
  const triple = { name: "Triple felina", applied: "2026-12-18" };
  const gata: VaccinePet = { ...adulto, species: "gato" };
  expect(sugerir(gata, triple)).toMatchObject({ kind: "asksFirst" });
  expect(sugerir(gata, { ...triple, first: true })).toMatchObject({ date: "2027-01-08", reason: "second" });
  expect(sugerir(gata, { ...triple, first: false })).toMatchObject({ date: "2029-12-18", reason: "booster", every: 3 });
  expect(sugerir(gata, { ...triple, first: false, every: 1 })).toMatchObject({ date: "2027-12-18", every: 1 });
  // Una frecuencia que no está en la lista no cuenta.
  expect(sugerir(gata, { ...triple, first: false, every: 9 })).toMatchObject({ date: "2029-12-18" });
});

test("primer refuerzo: al año, aunque después sea cada 3", () => {
  const joven: VaccinePet = { ...adulto, birthDate: "2026-03-01", applied: [{ id: "a", name: "Parvovirus", on: "2026-11-25" }] };
  expect(sugerir(joven, { name: "Parvovirus", applied: "2026-12-16" })).toMatchObject({ date: "2027-12-16", reason: "firstBooster" });
  expect(sugerir(joven, { name: "Parvovirus", applied: "2026-12-16", every: 3 })).toMatchObject({ date: "2029-12-16", reason: "booster" });
  const segundaDosis: VaccinePet = { ...adulto, applied: [{ id: "a", name: "Parvovirus", on: "2026-11-25" }] };
  expect(sugerir(segundaDosis, { name: "Parvovirus", applied: "2026-12-16" })).toMatchObject({ date: "2027-12-16", reason: "firstBooster" });
});

test("edad: con solo el año, cuenta cuando ya no puede ser una cría", () => {
  const soloAnio = (birthDate: string): VaccinePet => ({ ...adulto, birthDate, birthPrecision: "year", applied: [{ id: "a", name: "Parvo", on: "2025-06-01" }] });
  expect(sugerir(soloAnio("2026-01-01"), { name: "Parvo", applied: "2026-12-20" })).toMatchObject({ reason: "booster" });
  expect(sugerir({ ...adulto, birthDate: null, birthPrecision: null }, { name: "Rabia", applied: "2026-12-20" })).toMatchObject({ date: "2027-12-20" });
});

test("historial: una dosis más reciente manda; el registro que se corrige no cuenta", () => {
  const conRabia: VaccinePet = { ...adulto, applied: [{ id: "nueva", name: "Antirrábica", on: "2026-01-10" }] };
  expect(sugerir(conRabia, { name: "Rabia", applied: "2025-01-08" })).toMatchObject({ kind: "superseded", by: "2026-01-10" });
  expect(sugerir(conRabia, { name: "Rabia", applied: "2026-01-09" }, "nueva")).toMatchObject({ kind: "date", date: "2027-01-09" });
});

test("refuerzo que ya tocaba: no se propone una fecha vencida", () => {
  expect(sugerir(adulto, { name: "Bordetella", applied: "2025-03-10" })).toMatchObject({ kind: "past", date: "2026-03-10" });
});

test("múltiple: la frecuencia depende de lo que incluye", () => {
  const refuerzo = { name: "Múltiple", applied: "2026-12-20", first: false };
  expect(sugerir(adulto, refuerzo)).toMatchObject({ date: "2027-12-20", every: 1 });
  expect(sugerir(adulto, { ...refuerzo, parts: [] })).toMatchObject({ date: "2027-12-20", every: 1 });
  expect(sugerir(adulto, { ...refuerzo, parts: ["distemper", "parvovirus"] })).toMatchObject({ date: "2029-12-20", every: 3 });
  // Con algo que va cada año, no se puede espaciar.
  const conLepto = sugerir(adulto, { ...refuerzo, parts: ["distemper", "lepto"], every: 3 });
  expect(conLepto).toMatchObject({ date: "2027-12-20", every: 1, rule: { note: "Va cada año por lo que incluye: leptospirosis." } });
  expect(sugerir({ ...adulto, species: "gato" }, { name: "Cuádruple felina", applied: "2026-12-20", first: false, parts: ["rabies"] })).toMatchObject({ every: 1 });
});

test("una combinada cuenta como aplicación de lo que incluye", () => {
  const con: VaccinePet = { ...adulto, applied: [{ id: "m", name: "Séxtuple", on: "2026-06-06", parts: ["lepto"] }] };
  expect(sugerir(con, { name: "Leptospirosis", applied: "2026-05-01" })).toMatchObject({ kind: "superseded", by: "2026-06-06" });
  expect(sugerir(con, { name: "Leptospirosis", applied: "2026-12-20" })).toMatchObject({ kind: "date", every: 1 });
  expect(sugerir(con, { name: "Rabia", applied: "2026-05-01" })).toMatchObject({ kind: "date" });
});
