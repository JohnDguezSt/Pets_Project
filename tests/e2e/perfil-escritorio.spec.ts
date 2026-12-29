import { expect, test, type Locator } from "@playwright/test";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/* Perfil y Peso con el ancho de escritorio (maqueta aprobada 2026-12-24), contra Supabase LOCAL. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const caja = async (elemento: Locator) => (await elemento.boundingBox())!;

test("perfil: datos a la izquierda, pestañas a la derecha y un solo anuncio", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("perfil-ancho"));
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });

  for (const width of [1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/mis-mascotas/${id}`);
    const nombre = await caja(page.getByRole("heading", { level: 1, name: "Nala" }));
    const pestanas = await caja(page.getByRole("tablist", { name: "Secciones del perfil" }));
    expect(nombre.x + nombre.width).toBeLessThanOrEqual(pestanas.x);
    // Cabe debajo del menú; en una ventana baja pasa al final de la derecha. Nunca dos veces.
    const publicidad = page.getByRole("link", { name: /^Publicidad/ });
    await expect(publicidad).toHaveCount(1);
    expect((await caja(publicidad)).x).toBeLessThan(nombre.x);
    await page.setViewportSize({ width, height: 640 });
    await expect(publicidad).toHaveCount(1);
    const despedida = await caja(page.getByText("¿Nala ya no está contigo?").filter({ visible: true }));
    expect((await caja(publicidad)).x).toBeGreaterThanOrEqual(pestanas.x);
    expect((await caja(publicidad)).y).toBeGreaterThan(despedida.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await sinViolaciones(page);

  // «Agregar foto» está con la mascota y también en la pestaña Fotos.
  const agregar = page.getByRole("button", { name: "Agregar foto" }).filter({ visible: true });
  await expect(agregar).toHaveCount(1);
  await page.getByRole("tab", { name: "Fotos" }).click();
  await expect(page.getByRole("tabpanel", { name: "Fotos" }).getByRole("button", { name: "Agregar foto" }).first()).toBeVisible();
  await sinViolaciones(page);
});

test("peso: se registra junto a la gráfica, sin salir de la pantalla", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("peso-ancho"));
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}/peso`);

  // Lo que falta se marca aquí mismo.
  const guardar = page.getByRole("button", { name: "Guardar peso" });
  await guardar.click();
  await expect(page.getByRole("textbox", { name: "Peso" })).toHaveAttribute("aria-invalid", "true");

  for (const [veces, valor] of ["11.2", "11.6", "12.1"].entries()) {
    await page.getByRole("textbox", { name: "Peso" }).fill(valor);
    await guardar.click();
    await expect(page.getByRole("table").getByRole("row")).toHaveCount(veces + 2);
    await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}/peso`));
    await expect(page.getByRole("textbox", { name: "Peso" })).toHaveValue("");
  }
  await expect(page.locator("[data-toast]").filter({ hasText: "Peso guardado." })).toBeVisible();
  await expect(page.getByRole("img", { name: /Peso de Nala de/ })).toBeVisible();
  await sinViolaciones(page);

  // En el teléfono sigue el botón que abre el formulario.
  await page.setViewportSize(TELEFONO);
  await expect(page.getByRole("link", { name: "Registrar peso" })).toBeVisible();
  await expect(guardar).toBeHidden();
});
