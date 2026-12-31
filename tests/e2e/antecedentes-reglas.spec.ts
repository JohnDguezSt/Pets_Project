import { expect, test } from "@playwright/test";
import { careCatalog } from "../../src/domain/care/catalog";
import { type CareCondition, conditionCare, conditionRules, inSentence } from "../../src/domain/care/conditions";
import { type CarePet, type CareState, hasCare, suggestCare } from "../../src/domain/care/suggest";
import { fold } from "../../src/domain/vaccines/suggest";

/** Reglas puras de lo que cada antecedente suma a las revisiones: no necesitan navegador. */
const HOY = "2026-12-27";
const nada: CareState = { traits: [], size: null, answers: {} };
const tiene = (name: string, extra: Partial<CareCondition> = {}): CareCondition => ({
  id: "0b6f2c1e-93f1-4a55-8a35-1f2f0c9a7d11",
  kind: "condition",
  name,
  suspected: false,
  resolved: false,
  onMedication: false,
  note: null,
  ...extra,
});
const perro: CarePet = {
  species: "perro",
  breed: "Pastor alemán",
  female: false,
  notSterilized: false,
  birthDate: "2017-05-14",
  birthPrecision: "day",
  applied: [],
  heartwormGiven: true,
  conditions: [],
};
const suma = (name: string, extra?: Partial<CareCondition>, species = "perro") => conditionCare(species, tiene(name, extra))?.name ?? null;
const revisiones = (pet: Partial<CarePet>, state: Partial<CareState> = {}) =>
  suggestCare({ ...perro, ...pet }, { ...nada, ...state }, HOY)
    .ask.filter(({ item }) => item.kind !== "vaccine")
    .map(({ item }) => item.key);

test("la lista: claves válidas, cada nombre se reconoce y solo sustituye revisiones que existen", () => {
  for (const [species, rules] of Object.entries(conditionRules)) {
    const general = (careCatalog[species] ?? []).map(({ key }) => key);
    expect(new Set(rules.map(({ key }) => key)).size).toBe(rules.length);
    for (const rule of rules) {
      expect(rule.key).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
      expect(general).not.toContain(rule.key);
      expect(rule.source.url).toMatch(/^https?:\/\//);
      // La primera regla que reconoce su nombre es la suya, y no la de otra.
      expect(rules.find(({ match }) => match.test(fold(rule.condition)))?.key, `${species}: ${rule.condition}`).toBe(rule.key);
      for (const key of rule.replaces ?? []) expect(general).toContain(key);
    }
  }
});

test("lo confirmado suma su revisión; una sospecha, solo una pregunta; lo que pasó, nada", () => {
  expect(suma("Soplo en el corazón")).toBe("Ultrasonido del corazón");
  expect(conditionCare("perro", tiene("Soplo en el corazón", { suspected: true }))).toMatchObject({ name: "Confirmar: soplo en el corazón", toConfirm: true });
  expect(suma("Epilepsia", { suspected: true, resolved: true })).toBeNull();
  expect(suma("Hipotiroidismo", { resolved: true })).toBeNull();
  // Lo que suele volver sigue contando.
  expect(suma("Cálculos en la orina", { resolved: true })).toBe("Buscar cálculos nuevos");
  expect(suma("Problema de dientes", { resolved: true }, "conejo")).toBe("Revisión de dientes");
});

test("sin guía, o si la guía es para quien toma medicina, se pregunta cada cuánto", () => {
  expect(suma("Epilepsia", { onMedication: true })).toBe("Sangre y nivel de su medicina");
  expect(suma("Epilepsia")).toBe("Seguimiento: epilepsia");
  expect(suma("Asma")).toBe("Seguimiento: asma");
  expect(conditionCare("perro", tiene("Asma"))?.source).toBeUndefined();
  for (const extra of [{}, { suspected: true }]) expect(conditionCare("perro", tiene("Asma", extra))?.key).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
});

test("no confunde nombres parecidos", () => {
  const seguimiento = ["Gusano del corazón", "Diabetes insípida", "Cálculo dental", "Glándula suprarrenal", "Dolor de oído"];
  for (const name of seguimiento) expect(suma(name), name).toMatch(/^Seguimiento/);
  expect(suma("Anemia inmunomediada", {}, "gato")).toMatch(/^Seguimiento/);
  expect(suma("Hipotiroidismo", {}, "gato")).toMatch(/^Seguimiento/);
  expect(suma("FIV", {}, "gato")).toBe("Revisión general");
  expect(suma("Insuficiencia RENAL crónica")).toBe("Sangre, orina y presión");
  expect(inSentence("Epilepsia")).toBe("epilepsia");
  expect(inSentence("FIV positivo")).toBe("FIV positivo");
});

test("alergias, cirugías y reacciones: solo la reacción a una vacuna cambia algo", () => {
  expect(suma("Pollo", { kind: "allergy" })).toBeNull();
  expect(suma("Cirugía de corazón", { kind: "surgery" })).toBeNull();
  expect(suma("Anestesia", { kind: "reaction" })).toBeNull();
  expect(suma("Vacuna", { kind: "reaction" })).toBe("Cómo ponerle las próximas vacunas");
  expect(suma("Antirrábica", { kind: "reaction" })).toBe("Cómo ponerle las próximas vacunas");
  expect(conditionCare("gato", tiene("Vacuna", { kind: "reaction" }))?.source).toBeUndefined();
});

test("van primero, no se repiten con las de su edad o su raza, y dos iguales se piden una vez", () => {
  expect(revisiones({})).toEqual(["exam", "blood_urine", "blood_pressure", "heartworm"]);
  expect(revisiones({ conditions: [tiene("Enfermedad renal")] })).toEqual(["condition_kidney", "exam", "heartworm"]);
  expect(revisiones({ conditions: [tiene("Soplo"), tiene("Cardiopatía")] }).filter((key) => key === "condition_heart")).toHaveLength(1);
  // Una sospecha no quita nada de lo general.
  expect(revisiones({ conditions: [tiene("Enfermedad renal", { suspected: true })] })).toEqual(expect.arrayContaining(["exam", "blood_urine", "blood_pressure"]));
});

test("se responden como las demás: vuelven cuando toca otra vez", () => {
  const conditions = [tiene("Diabetes")];
  const gato = { species: "gato", breed: null, conditions };
  const hecho = (on: string) => ({ answers: { condition_diabetes: { answer: "done" as const, on } } });
  expect(revisiones(gato)).toContain("condition_diabetes");
  expect(revisiones(gato, hecho("2026-08-01"))).not.toContain("condition_diabetes");
  expect(revisiones(gato, hecho("2026-06-27"))).toContain("condition_diabetes");
});

test("una especie sin lista general también pregunta por sus antecedentes", () => {
  expect(hasCare({ ...perro, species: "ave" })).toBe(false);
  expect(hasCare({ ...perro, species: "ave", conditions: [tiene("Asma")] })).toBe(true);
  expect(revisiones({ species: "ave", conditions: [tiene("Asma")] })).toHaveLength(1);
});
