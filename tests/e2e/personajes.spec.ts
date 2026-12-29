import { existsSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { characterName, DOG_LOOKS, lookOfBreed } from "../../src/domain/animals/character";
import { colorsFor } from "../../src/domain/animals/color";
import { arrange, castOf, lineUp } from "../../src/features/characters/cast";
import { readyCharacter } from "../../src/features/characters/character";
import { characterImages, characterSrc } from "../../src/features/characters/images";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

test("la raza dice el tipo, y si no lo dice no se inventa", () => {
  const casos = {
    "Pastor alemán": "paradas",
    "Corgi galés pembroke": "paradas",
    "Labrador retriever": "caidas",
    "retriever de pelo rizado": "rizado",
    "Golden retriever": "golden",
    "Setter irlandés": "golden",
    Goldendoodle: "rizado",
    "Border collie": "collie",
    "Collie de pelo corto": "caidas",
    "Pastor de Anatolia": "caidas",
    Xoloitzcuintle: "xolo",
    "Perro sin pelo del Perú": "xolo",
    "Dálmata": "dalmata",
    Beagle: "caidas",
    "Poodle (caniche)": "rizado",
    "Bichón maltés": "largo",
    "Schnauzer miniatura": "barba",
    "Husky siberiano": "husky",
    "Akita inu": "husky",
    Pomerania: "pomerania",
    Samoyedo: "pomerania",
    "Yorkshire terrier": "largo",
    Mestizo: null,
    Pug: "chato",
    "Bulldog francés": "chato",
    "Shar pei": "chato",
    Puggle: null,
    "": null,
  };
  for (const [raza, tipo] of Object.entries(casos)) expect(lookOfBreed(raza), raza).toBe(tipo);
});

test("cada color tiene nombre de personaje, muestra y archivo", () => {
  const perro = { dog: true, breed: null };
  const existentes = { largo: ["miel", "fuego", "blanco", "manchado"], chato: ["leonado", "negro", "manchado"], husky: ["negro", "gris", "cobrizo"], pomerania: ["naranja", "blanco", "negro"], golden: ["miel", "blanco", "cobrizo"], collie: ["negroblanco", "chocolate", "gris"], xolo: ["negro", "chocolate"], dalmata: ["manchado"] } as Record<string, string[]>;
  for (const looksLike of DOG_LOOKS)
    for (const color of colorsFor("perro")) {
      const name = characterName({ ...perro, looksLike, color });
      expect(name).not.toBeNull();
      if (existentes[looksLike]) expect(existentes[looksLike]).toContain(name!.split("-")[2]);
    }
  // Ningún perro se queda sin personaje, aunque la imagen de su tipo no haya llegado.
  for (const looksLike of DOG_LOOKS)
    for (const color of colorsFor("perro")) expect(readyCharacter({ ...perro, looksLike, color }), `${looksLike} ${color}`).not.toBeNull();
  expect(characterName({ dog: false, breed: null, looksLike: "caidas", color: "miel" })).toBeNull();
  const tokens = readFileSync("src/design-system/tokens/semantic.css", "utf8");
  for (const color of ["perro", "gato", "conejo", "pez"].flatMap(colorsFor)) expect(tokens).toContain(`--coat-${color}:`);
  for (const name of Object.keys(characterImages)) expect(existsSync(`public${characterSrc(name)}`), name).toBe(true);
});

test("el grupo cabe, y nadie tapa una pata", () => {
  const nombres = Object.keys(characterImages);
  for (let n = 1; n <= 5; n++)
    for (let turno = 0; turno < nombres.length; turno++) {
      const cast = Array.from({ length: n }, (_, i) => ({ name: String(i), character: nombres[(turno + i * 4) % nombres.length]! }));
      const puestos = arrange(cast, { width: 640, height: 176, end: 32 });
      expect(puestos).toHaveLength(n);
      // El primero de la lista es el último en pintarse: queda al frente.
      expect(puestos.at(-1)).toMatchObject({ name: "0", front: true, shadeOf: null });
      const deIzquierda = lineUp(cast).map(({ name }) => puestos.find((uno) => uno.name === name)!);
      deIzquierda.forEach((uno, i) => {
        const m = characterImages[uno.character]!;
        expect(uno.x + Math.min(m[0], m[2]) * uno.width).toBeGreaterThanOrEqual(0);
        expect(uno.x + Math.max(m[1], m[3]) * uno.width).toBeLessThanOrEqual(1 - 32 / 640 + 1e-9);
        expect(m[4] * uno.width * 640).toBeLessThanOrEqual(176 + 1e-9);
        const otro = deIzquierda[i + 1];
        if (!otro) return;
        const base = uno.x + m[3] * uno.width - (otro.x + characterImages[otro.character]![2] * otro.width);
        expect(base).toBeLessThanOrEqual(0.05 * Math.min(uno.width, otro.width) + 1e-9);
      });
    }
});

test("al frente va la de lo que sigue; las demás se turnan y quien no tiene no sale", () => {
  const pets = ["a", "b", "c", "d"].map((id) => ({ id, name: id, character: id === "c" ? null : "perro-caidas-miel" }));
  const orden = (dia: string, sigue?: string) => castOf(pets, dia, sigue).map((uno) => uno.name).join("");
  expect(orden("2026-12-28", "b")[0]).toBe("b");
  expect(orden("2026-12-28", "b")).toHaveLength(3);
  expect(new Set(["2026-12-28", "2026-12-29", "2026-12-30"].map((dia) => orden(dia)[0])).size).toBe(3);
  expect(castOf([], "2026-12-28")).toEqual([]);
});

/** Una raza y un color cuya imagen todavía no llega, mientras quede alguno. */
function sinImagen() {
  const colores = { fuego: "Negro y café", chocolate: "Chocolate", manchado: "Manchado" } as const;
  for (const raza of ["Labrador retriever", "Chihuahua", "Poodle (caniche)", "Pug"])
    for (const [color, nombre] of Object.entries(colores)) {
      const name = characterName({ dog: true, breed: raza, looksLike: null, color: color as keyof typeof colores });
      if (name && !readyCharacter({ dog: true, breed: raza, looksLike: null, color: color as keyof typeof colores })) return { raza, color: nombre };
    }
  return null;
}

/** El personaje que se ve en la página. */
const personaje = (page: Page, nombre: string) => page.locator(`main img[src="/personajes/${nombre}.webp"]:visible`);

test("el color y la raza ponen su personaje en toda la app", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
  test.setTimeout(120_000);
  await crearCuentaConfirmada(page, correoDePrueba("personajes"));

  // Sin color: Mis mascotas lo pregunta y, con un toque, sale arriba.
  await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  await page.goto("/mis-mascotas");
  const color = page.getByRole("group", { name: "¿De qué color es Thor?" });
  await color.getByRole("radio", { name: "Miel" }).check();
  await expect(color.getByRole("status")).toHaveText("Guardado. Su personaje viene en camino");
  // Sin raza no se sabe a cuál se parece: también se pregunta.
  const parecido = page.getByRole("group", { name: "¿A cuál se parece Thor?" });
  await parecido.getByRole("radio", { name: "Orejas caídas" }).check();
  await expect(parecido.getByRole("status")).toHaveText("Listo, su personaje ya está arriba");
  await expect(personaje(page, "perro-caidas-miel").first()).toBeVisible();
  await expect(parecido).toBeHidden({ timeout: 10_000 });
  await sinViolaciones(page);

  for (const ruta of ["/", "/agenda"]) {
    await page.goto(ruta);
    await expect(personaje(page, "perro-caidas-miel").first()).toBeVisible();
  }

  // Al editar: la raza manda sobre el parecido, y el cambio se ve antes de guardar.
  await page.goto("/mis-mascotas");
  await page.getByRole("list", { name: "Tus animales" }).getByRole("link", { name: /Thor/ }).click();
  await page.waitForURL(/mis-mascotas\/[0-9a-f-]{36}/);
  const perfil = page.url().split("?")[0]!;
  await page.goto(`${perfil}/editar`);
  const quien = page.getByRole("group", { name: "¿A cuál se parece?" });
  await expect(quien.getByRole("radio", { name: "Orejas caídas" })).toBeChecked();
  await page.getByRole("combobox", { name: /^Raza/ }).fill("Schnauzer");
  await expect(quien).toBeHidden();
  await page.getByRole("radio", { name: "Gris" }).check();
  await expect(page.getByText("Así saldrá Thor")).toBeVisible();
  await expect(personaje(page, "perro-barba-gris")).toBeVisible();
  // Un tipo que aún no tiene imagen lo dice y deja la huella.
  const falta = sinImagen();
  if (falta) {
    await page.getByRole("combobox", { name: /^Raza/ }).fill(falta.raza);
    await page.getByRole("radio", { name: falta.color, exact: true }).check();
    await expect(page.getByText("Su personaje viene en camino")).toBeVisible();
    await page.getByRole("radio", { name: "Gris" }).check();
  }
  await page.getByRole("combobox", { name: /^Raza/ }).fill("Schnauzer");
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar cambios" }).first().click();
  await expect(page.locator("[data-toast]")).toHaveText("Cambios guardados.");
  await expect(page.locator("main dl").getByText("Gris", { exact: true })).toBeVisible();

  // En su perfil, sobre el cielo de Inicio; en celular, ni cielo ni personaje.
  await page.reload();
  const cielo = page.locator("[data-sky-top]");
  for (const [width, height, sale] of [[1440, 900, true], [820, 1180, true], [390, 844, false]] as const) {
    await page.setViewportSize({ width, height });
    await expect(cielo).toBeVisible({ visible: sale });
    await expect(personaje(page, "perro-barba-gris")).toHaveCount(sale ? 1 : 0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await sinViolaciones(page);
  await page.goto("/mis-mascotas");
  await expect(personaje(page, "perro-barba-gris").first()).toBeVisible();

  // Es opcional: tocar el color elegido lo quita.
  await page.goto(`${perfil}/editar`);
  await page.getByRole("radio", { name: "Gris" }).click();
  await expect(page.getByRole("radio", { name: "Gris" })).not.toBeChecked();
  await expect(page.getByText("Elige su color")).toBeVisible();

  // Un gato guarda su color y no pregunta por un personaje que no existe.
  await page.goto("/mis-mascotas/nueva");
  await page.getByRole("radio", { name: "Gato" }).check();
  await expect(page.getByRole("radio", { name: "Atigrado" })).toBeVisible();
  await expect(page.getByText("Elige su color")).toHaveCount(0);
});
