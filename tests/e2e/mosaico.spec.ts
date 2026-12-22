import { expect, test } from "@playwright/test";
import { narrowMosaic, type Tile, wideMosaic } from "../../src/features/animals/mosaic";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

/** Cada celda del rectángulo está ocupada exactamente una vez: ni huecos ni tarjetas encimadas. */
function celdas(tiles: Tile[]) {
  return tiles.flatMap((t) =>
    Array.from({ length: t.columns * t.rows }, (_, i) => `${t.row + Math.floor(i / t.columns)}:${t.column + (i % t.columns)}`),
  );
}

test.describe("mosaico (reglas puras)", () => {
  for (const [nombre, mosaico, columnas] of [
    ["ancho", wideMosaic, 4],
    ["móvil", narrowMosaic, 2],
  ] as const) {
    test(`${nombre}: sin huecos ni encimadas de 2 a 60 mascotas`, () => {
      for (let n = 2; n <= 60; n++) {
        const tiles = mosaico(n);
        const ocupadas = celdas(tiles);
        const filas = Math.max(...tiles.map((t) => t.row + t.rows - 1));
        expect(tiles).toHaveLength(n);
        expect(new Set(ocupadas).size, `encimadas con ${n}`).toBe(ocupadas.length);
        expect(ocupadas, `huecos con ${n}`).toHaveLength(filas * columnas);
        expect(tiles.every((t) => t.column >= 1 && t.column + t.columns - 1 <= columnas)).toBe(true);
      }
    });
  }
});

test("dos a la mitad y la lista se recuerda", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await crearCuentaConfirmada(page, correoDePrueba("mosaico"));
  await registrarMascota(page, { nombre: "Hela", especie: "Perro" });
  await registrarMascota(page, {
    nombre: "Zeus",
    especie: "Perro",
    datos: async (p) => p.getByRole("radio", { name: "Macho" }).check(),
  });

  const lista = page.getByRole("list", { name: "Tus animales" });
  const cajas = async () => {
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
    return Promise.all((await lista.getByRole("listitem").all()).map(async (li) => (await li.boundingBox())!));
  };

  // Escritorio: lado a lado, del mismo tamaño y dentro de la pantalla.
  await page.goto("/mis-mascotas");
  await expect(lista.getByRole("listitem")).toHaveCount(2);
  let [a, b] = await cajas();
  expect(a!.y).toBe(b!.y);
  expect(Math.abs(a!.width - b!.width)).toBeLessThan(1);
  expect(a!.width).toBeGreaterThan(500);
  expect(b!.y + b!.height).toBeLessThanOrEqual(900);

  // Móvil: una arriba de la otra, y las dos caben sobre la barra inferior.
  await page.setViewportSize({ width: 390, height: 844 });
  [a, b] = await cajas();
  expect(a!.x).toBe(b!.x);
  expect(b!.y).toBeGreaterThan(a!.y + a!.height);
  const barra = (await page.getByRole("navigation").filter({ visible: true }).boundingBox())!;
  expect(b!.y + b!.height).toBeLessThanOrEqual(barra.y);
  await expect(page.getByRole("link", { name: "Registrar mascota" })).toBeVisible();
  await sinViolaciones(page);

  // Lista: foto y datos; en pantalla ancha, dos columnas.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Lista" }).click();
  await expect(page.getByRole("button", { name: "Lista" })).toHaveAttribute("aria-pressed", "true");
  await expect(lista.getByRole("listitem").filter({ hasText: "Zeus" })).toContainText("Macho");
  [a, b] = await cajas();
  expect(a!.y).toBe(b!.y);
  expect(a!.height).toBeGreaterThan(120);
  await sinViolaciones(page);
  await page.setViewportSize({ width: 1100, height: 900 });
  [a, b] = await cajas();
  expect(a!.x).toBe(b!.x);

  // La elección sigue ahí al volver.
  await page.reload();
  await expect(page.getByRole("button", { name: "Lista" })).toHaveAttribute("aria-pressed", "true");
  await expect(lista.getByRole("listitem").filter({ hasText: "Zeus" })).toContainText("Macho");
  await page.getByRole("button", { name: "Mosaico" }).click();
  await expect(page.getByRole("button", { name: "Mosaico" })).toHaveAttribute("aria-pressed", "true");
});
