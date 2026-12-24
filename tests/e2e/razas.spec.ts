import { expect, test } from "@playwright/test";
import { BREED_MAX } from "../../src/features/animals/form-state";
import { breedSuggestions } from "../../src/i18n/breeds.es-MX";

/** Reglas puras de la lista de razas: no necesitan navegador. */
for (const [especie, razas] of Object.entries(breedSuggestions)) {
  test(`razas de ${especie}: sin repetir, en orden y caben en el campo`, () => {
    const [primera, ...resto] = razas;
    expect(primera).toBe("Mestizo");
    expect(new Set(razas.map((raza) => raza.toLowerCase())).size).toBe(razas.length);
    expect(resto).toEqual([...resto].sort((a, b) => a.localeCompare(b, "es")));
    expect(razas.filter((raza) => raza.length > BREED_MAX)).toEqual([]);
  });
}
