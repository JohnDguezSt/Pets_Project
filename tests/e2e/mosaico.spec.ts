import { expect, test } from "@playwright/test";
import { bigTiles, WIDE_COLUMNS, wideFillers } from "../../src/features/animals/mosaic";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

/** Acomoda las piezas como `grid-auto-flow: dense` y devuelve las celdas vacías. */
function huecos(count: number, columns: number): number {
  const { add, memories } = wideFillers(count, columns);
  const big = bigTiles(count);
  const pieces = [
    ...Array.from({ length: count }, (_, i) => (i < big ? [2, 2] : [1, 1])),
    [memories.span, 1],
    [add.span, 1],
  ] as [number, number][];
  const rows: boolean[][] = [];
  const row = (r: number) => (rows[r] ??= Array.from({ length: columns }, () => false));
  for (const [width, height] of pieces) {
    const cells = (r: number, c: number) =>
      Array.from({ length: width * height }, (_, i) => [r + Math.floor(i / width), c + (i % width)] as const);
    place: for (let r = 0; ; r++)
      for (let c = 0; c + width <= columns; c++)
        if (cells(r, c).every(([y, x]) => !row(y)[x])) {
          for (const [y, x] of cells(r, c)) row(y)[x] = true;
          break place;
        }
  }
  return rows.flat().filter((taken) => !taken).length;
}

test("mosaico ancho: sin huecos de 1 a 60 mascotas, con cualquier número de columnas", () => {
  for (const columns of WIDE_COLUMNS)
    for (let n = 1; n <= 60; n++) expect(huecos(n, columns), `${n} mascotas en ${columns} columnas`).toBe(0);
});

test("dos a la mitad y la lista se recuerda", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await crearCuentaConfirmada(page, correoDePrueba("mosaico"));
  // Otro animal: a quien tiene personaje se le pregunta su color arriba, y aquí se miden solo las fotos.
  await registrarMascota(page, { nombre: "Hela", especie: "Otro animal" });
  await registrarMascota(page, {
    nombre: "Zeus",
    especie: "Otro animal",
    datos: async (p) => p.getByRole("radio", { name: "Macho" }).check(),
  });

  const lista = page.getByRole("list", { name: "Tus animales" });
  const mascotas = lista.getByRole("listitem").filter({ hasText: /Hela|Zeus/ });
  const cajas = async () => {
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
    return Promise.all((await mascotas.all()).map(async (li) => (await li.boundingBox())!));
  };

  // Escritorio: lado a lado, del mismo tamaño y dentro de la pantalla.
  await page.goto("/mis-mascotas");
  await expect(mascotas).toHaveCount(2);
  let [a, b] = await cajas();
  expect(a!.y).toBe(b!.y);
  expect(Math.abs(a!.width - b!.width)).toBeLessThan(1);
  expect(a!.width).toBeGreaterThan(400);
  expect(b!.y + b!.height).toBeLessThanOrEqual(900);
  await expect(page.getByText("Nada para hoy")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver agenda" })).toHaveAttribute("href", "/agenda");

  // Móvil: también en dos columnas, y caben sobre la barra inferior.
  await page.setViewportSize({ width: 390, height: 844 });
  [a, b] = await cajas();
  expect(a!.y).toBe(b!.y);
  expect(b!.x).toBeGreaterThan(a!.x + a!.width);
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
  expect(a!.height).toBeGreaterThan(100);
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
