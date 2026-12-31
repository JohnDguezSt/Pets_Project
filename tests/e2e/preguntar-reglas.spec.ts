import { expect, test } from "@playwright/test";
import { careCatalog, sizeOfBreed } from "../../src/domain/care/catalog";
import { asksSize, careQuestions, type CareAnswer, type CarePet, type CareState, knowsLifestyle, suggestCare } from "../../src/domain/care/suggest";
import type { VaccinePart } from "../../src/domain/vaccines/schedule";
import { findVaccineRule } from "../../src/domain/vaccines/suggest";

/** Reglas puras de lo que conviene preguntar al veterinario: no necesitan navegador. */
const HOY = "2026-12-26";
const nada: CareState = { traits: [], size: null, answers: {} };
const thor: CarePet = {
  species: "perro",
  breed: "Pastor alemán",
  female: false,
  notSterilized: false,
  birthDate: "2017-05-14",
  birthPrecision: "day",
  applied: [
    { id: "m", name: "Refuerzo múltiple", on: "2026-06-06", precision: "day" },
    { id: "r", name: "Antirrábica", on: "2026-01-10", precision: "day" },
  ],
  heartwormGiven: true,
  conditions: [],
};
const gata: CarePet = { ...thor, species: "gato", breed: "Mestizo", female: true, birthDate: "2024-10-03", applied: [] };
const ver = (pet: CarePet, state: Partial<CareState> = {}, today = HOY) => {
  const { ask, later, settled } = suggestCare(pet, { ...nada, ...state }, today);
  return { ask: ask.map(({ item }) => item.key), later: later.map(({ item, on }) => `${item.key} ${on}`), settled: settled.map(({ item, how }) => `${item.key} ${how}`) };
};
const dijo = (key: string, answer: CareAnswer, on = HOY) => ({ answers: { [key]: { answer, on } } });

test("la lista: claves únicas, fuentes y vacunas que la app reconoce", () => {
  for (const [species, items] of Object.entries(careCatalog)) {
    expect(new Set(items.map(({ key }) => key)).size, species).toBe(items.length);
    for (const item of items) {
      expect(item.key).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
      expect(item.source.url).toMatch(/^https:\/\//);
      if (item.kind === "vaccine") expect(findVaccineRule(species, item.rule)?.names, `${species}: ${item.rule}`).toContain(item.rule);
    }
  }
});

test("perro grande de 9 años: revisiones de mayor, y las vacunas anotadas quedan resueltas", () => {
  expect(ver(thor)).toEqual({
    ask: ["vaccine_lepto", "exam", "blood_urine", "blood_pressure", "heartworm"],
    later: [],
    settled: ["vaccine_rabies recorded", "vaccine_multiple recorded"],
  });
});

test("cuándo es mayor depende de su tamaño; sin él, a los 9", () => {
  const a = (breed: string | null, birthDate: string, size: CareState["size"] = null) => ver({ ...thor, breed, birthDate }, { size }).ask.includes("exam");
  expect(a("Pastor alemán", "2018-12-26")).toBe(true);
  expect(a("Pastor alemán", "2018-12-27")).toBe(false);
  expect(a("Chihuahua", "2017-01-01")).toBe(false);
  expect(a("Chihuahua", "2016-12-26")).toBe(true);
  expect(a("Mestizo", "2018-06-01")).toBe(false);
  expect(a("Mestizo", "2018-06-01", "large")).toBe(true);
  expect(a(null, "2017-06-01")).toBe(true);
  // La raza conocida manda sobre lo respondido antes.
  expect(a("Chihuahua", "2017-06-01", "large")).toBe(false);
});

test("tamaño: se reconoce por la raza y, si no, se pregunta solo en perros", () => {
  expect(sizeOfBreed("dachshund (salchicha)")).toBe("small");
  expect(sizeOfBreed("corgi gales pembroke")).toBe("medium");
  expect(sizeOfBreed("gran danes")).toBe("large");
  expect(sizeOfBreed("puggle")).toBeNull();
  expect(sizeOfBreed("pastor americano miniatura")).toBeNull();
  expect(asksSize({ ...thor, breed: "Mestizo" })).toBe(true);
  expect(asksSize(thor)).toBe(false);
  expect(asksSize(gata)).toBe(false);
});

test("por raza: solo lo que tiene guía", () => {
  const joven = { ...thor, birthDate: "2022-09-02" };
  const doberman = { ...joven, breed: "Dóberman" };
  expect(ver({ ...doberman, notSterilized: true }).ask).toEqual(["vaccine_lepto", "heartworm", "heart_study", "gastropexy"]);
  expect(ver(doberman).ask).not.toContain("gastropexy");
  expect(ver({ ...doberman, birthDate: "2024-09-02" }).ask).toEqual(["vaccine_lepto", "heartworm", "joint_xray"]);
  expect(ver({ ...joven, breed: "Bulldog francés" }).ask).toContain("breathing");
  expect(ver({ ...joven, breed: "Bulldog americano" }).ask).not.toContain("breathing");
  expect(ver({ ...joven, breed: "Poodle miniatura" }).ask).toContain("heart_listen");
  expect(ver({ ...gata, breed: "Maine coon" }).ask).toContain("heart_ultrasound");
  expect(ver({ ...gata, breed: "Persa" }).ask).toContain("kidney_gene");
});

test("cachorra: lo que ya toca y lo que sigue, con su fecha", () => {
  const nala: CarePet = { ...thor, breed: "Corgi galés pembroke", birthDate: "2026-10-30", applied: [] };
  expect(ver(nala, { traits: ["boarding"] })).toEqual({
    ask: ["vaccine_rabies", "vaccine_multiple", "vaccine_bordetella"],
    later: ["vaccine_lepto 2027-01-22"],
    settled: [],
  });
});

test("cómo vive cambia la lista", () => {
  expect(ver(gata).ask).toEqual(["vaccine_rabies", "vaccine_triple"]);
  expect(ver(gata, { traits: ["outdoors"] }).ask).toContain("vaccine_leukemia");
  expect(ver({ ...gata, birthDate: "2026-06-01" }).ask).toContain("vaccine_leukemia");
  expect(knowsLifestyle("gato", [])).toBe(false);
  expect(knowsLifestyle("gato", ["pregnant"])).toBe(false);
  expect(knowsLifestyle("gato", ["none"])).toBe(true);
  expect(knowsLifestyle("conejo", [])).toBe(true);
});

test("respuestas: lo que se repite vuelve cuando toca; lo demás, solo si se deshace", () => {
  expect(ver(thor, dijo("blood_pressure", "ask")).ask).toContain("blood_pressure");
  expect(suggestCare(thor, { ...nada, ...dijo("exam", "ask") }, HOY).ask.find(({ item }) => item.key === "exam")?.saved).toBe(true);
  expect(ver(thor, dijo("exam", "done")).settled).toContain("exam done");
  expect(ver(thor, dijo("exam", "done", "2026-06-27")).ask).not.toContain("exam");
  expect(ver(thor, dijo("exam", "done", "2026-06-26")).ask).toContain("exam");
  expect(ver(thor, dijo("blood_pressure", "declined", "2025-12-26")).ask).toContain("blood_pressure");
  expect(ver(thor, dijo("vaccine_lepto", "declined", "2019-01-01")).settled).toContain("vaccine_lepto declined");
});

test("edad: sin fecha no hay revisiones por edad; con solo el año no se adelanta nada", () => {
  expect(ver({ ...thor, birthDate: null, birthPrecision: null }).ask).toEqual(["vaccine_lepto"]);
  expect(ver({ ...thor, birthDate: "2018-01-01", birthPrecision: "year" }).ask).not.toContain("exam");
  expect(ver({ ...thor, birthDate: "2017-01-01", birthPrecision: "year" }).ask).toContain("exam");
  expect(ver({ ...thor, birthDate: "2026-01-01", birthPrecision: "year", applied: [] })).toMatchObject({ later: [] });
});

test("gatos: estudios desde los 7 y revisión después de los 10", () => {
  expect(ver({ ...gata, birthDate: "2019-12-01" }).ask).toContain("cat_panel");
  expect(ver({ ...gata, birthDate: "2016-06-01" }).ask).not.toContain("exam");
  expect(ver({ ...gata, birthDate: "2014-10-03" }).ask).toContain("exam");
});

test("otras especies: conejos sin vacunas, caballos adultos, y nada para las demás", () => {
  expect(ver({ ...gata, species: "conejo", notSterilized: true }).ask).toEqual(["exam", "spay"]);
  expect(ver({ ...gata, species: "caballo" }, { traits: ["events"] }).ask).toHaveLength(4);
  expect(ver({ ...gata, species: "ave" })).toEqual({ ask: [], later: [], settled: [] });
});

test("la múltiple dice qué incluye: lo que traía queda resuelto, y si no se sabe, se pregunta", () => {
  const con = (parts: VaccinePart[] | null, species = "perro", name = "Múltiple"): CarePet => ({
    ...thor,
    species,
    applied: [{ id: "m", name, on: "2026-06-06", precision: "day", parts }],
  });
  const lepto = (pet: CarePet) => suggestCare(pet, nada, HOY).ask.find(({ item }) => item.key === "vaccine_lepto");

  expect(ver(con(["distemper", "lepto", "rabies"])).settled).toEqual(["vaccine_rabies recorded", "vaccine_multiple recorded", "vaccine_lepto recorded"]);
  expect(suggestCare(con(["lepto"]), nada, HOY).settled.map(({ within }) => within)).toEqual([false, true]);

  expect(lepto(con(null))).toMatchObject({ maybeIn: { id: "m" }, why: expect.stringContaining("A veces ya viene") });
  expect(lepto(con(["distemper"]))).toMatchObject({ why: expect.stringContaining("Su última múltiple no la incluye.") });
  expect(lepto(con(["distemper"]))?.maybeIn).toBeUndefined();
  expect(lepto({ ...thor, applied: [] })?.maybeIn).toBeUndefined();

  const gatita = { ...con(["leukemia"], "gato", "Triple felina"), birthDate: "2026-06-01" };
  expect(ver(gatita).settled).toContain("vaccine_leukemia recorded");
});

test("a la cita van las marcadas; sin marcar, todas", () => {
  const canela: CarePet = { ...thor, applied: [], birthDate: null, birthPrecision: null, breed: null };
  const marcada = { ...nada, ...dijo("vaccine_rabies", "ask") };
  expect(careQuestions(canela, marcada, HOY)).toEqual({ questions: ["¿Le toca la vacuna contra la rabia?"], vaccinesOnly: true });
  expect(careQuestions(canela, marcada, HOY, true).questions).toHaveLength(1);
  expect(careQuestions(canela, nada, HOY).questions).toEqual([]);
  expect(careQuestions(canela, nada, HOY, true).questions).toHaveLength(3);
  expect(careQuestions(thor, nada, HOY, true).vaccinesOnly).toBe(false);
  // Cada una se lee como pregunta y cabe en la cita.
  for (const items of Object.values(careCatalog)) for (const { question } of items) expect(question).toMatch(/^¿[^?]{5,190}\?$/);
});
