import { existsSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { characterName, LOOKS, lookOfBreed } from "../../src/domain/animals/character";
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
  for (const [raza, tipo] of Object.entries(casos)) expect(lookOfBreed("perro", raza), raza).toBe(tipo);
});

test("en las demás especies lo dice la especie, la raza o la variedad", () => {
  const casos = [
    ["gato", "Siamés", "corto"],
    ["gato", "Doméstico de pelo largo", "largo"],
    ["gato", "British longhair", "largo"],
    ["gato", "British shorthair", "robusto"],
    ["gato", "Exótico de pelo corto", "robusto"],
    ["gato", "Mestizo", null],
    ["conejo", "Belier holandés (holland lop)", "caidas"],
    ["conejo", "Enano holandés (netherland dwarf)", "paradas"],
    ["conejo", "Cabeza de león", "melena"],
    ["ave", "Periquito", "curvo"],
    ["ave", "", null],
    ["ninfa", "", "curvo"],
    ["gallina", "", "corral"],
    ["reptil", "Dragón barbudo", "lagarto"],
    ["tortuga", "De orejas rojas", "tortuga"],
    ["betta", "", "aletas"],
    ["pez", "Pez payaso", "alargado"],
    ["hamster", "Ruso", "hamster"],
    ["chinchilla", "", "cuyo"],
    ["huron", "", "huron"],
    // Sin personajes: conservan la huella.
    ["caballo", "Azteca", null],
    ["animal", "", null],
  ] as const;
  for (const [especie, raza, tipo] of casos) expect(lookOfBreed(especie, raza), `${especie} ${raza}`).toBe(tipo);
  // Un tipo de otra especie no se toma en cuenta.
  expect(characterName({ species: "gato", breed: null, looksLike: "husky", color: "gris" })).toBeNull();
  expect(characterName({ species: "caballo", breed: null, looksLike: "caidas", color: "cafe" })).toBeNull();
});

const familias = Object.keys(LOOKS) as (keyof typeof LOOKS)[];
/** Una especie de cada tipo de la familia «otro», que no se pregunta. */
const especiesDe = (familia: keyof typeof LOOKS) => (familia === "otro" ? ["hamster", "cobaya", "huron"] : [familia]);

test("ningún tipo ni color se queda sin su personaje, su muestra y su archivo", () => {
  /** Imágenes que aún no llegan: salen con las de otro tipo. */
  const enCamino = ["gato-largo-blanco"];
  const tokens = readFileSync("src/design-system/tokens/semantic.css", "utf8");
  const usadas = new Set<string>();
  for (const familia of familias)
    for (const especie of especiesDe(familia))
      for (const looksLike of LOOKS[familia])
        for (const color of colorsFor(especie)) {
          const pet = { species: especie, breed: null, looksLike, color };
          const name = characterName(pet)!;
          expect(tokens).toContain(`--coat-${color}:`);
          expect(readyCharacter(pet), name).toBe(enCamino.includes(name) ? "gato-corto-blanco" : name);
          usadas.add(readyCharacter(pet)!);
        }
  // Y ninguna imagen se queda sin usar.
  expect(Object.keys(characterImages).filter((name) => !usadas.has(name))).toEqual([]);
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
  // En celular se asoma también junto al color, sin subir a la vista previa.
  const antes = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("fieldset:has([name=color]) + div").locator('img[src*="perro-barba-gris"]')).toBeVisible();
  await page.setViewportSize(antes);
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

  // Un gato también pregunta a cuál se parece, entre los suyos.
  await page.goto("/mis-mascotas/nueva");
  await page.getByRole("radio", { name: "Gato" }).check();
  await page.getByRole("radio", { name: "Atigrado" }).check();
  const gatos = page.getByRole("group", { name: "¿A cuál se parece?" });
  await expect(gatos.getByRole("radio")).toHaveCount(3);
  // Las opciones salen del color elegido y cambian con él.
  await expect(gatos.locator('img[src*="gato-corto-atigrado"]')).toBeVisible();
  await page.getByRole("radio", { name: "Negro", exact: true }).check();
  await expect(gatos.locator('img[src*="-negro.webp"]')).toHaveCount(3);
  await page.getByRole("radio", { name: "Atigrado" }).check();
  await gatos.getByRole("radio", { name: "Cara redonda" }).check();
  await expect(personaje(page, "gato-robusto-atigrado").first()).toBeVisible();
  // La especie ya dice el tipo, aunque venga de la lista larga.
  await page.getByRole("radio", { name: /^Otra especie/ }).check();
  await page.getByRole("combobox", { name: /especie/i }).click();
  await page.getByRole("option", { name: "Hámster" }).click();
  await page.getByRole("radio", { name: "Miel" }).check();
  await expect(gatos).toHaveCount(0);
  await expect(personaje(page, "otro-hamster-miel").first()).toBeVisible();
  await sinViolaciones(page);
  // Y quien no tiene personajes solo guarda su color.
  await page.getByRole("combobox", { name: /especie/i }).click();
  await page.getByRole("option", { name: "Caballo" }).click();
  await expect(page.getByRole("radio", { name: "Miel" })).toHaveCount(0);
  await expect(page.getByText("Elige su color")).toHaveCount(0);
});
