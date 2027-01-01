import { expect, test } from "@playwright/test";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { abrirTarjeta, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/* Contacto de emergencia y «Lo que hay que saber», contra Supabase LOCAL. Los nombres y teléfonos son inventados. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

test("se agregan desde el perfil, se ven ahí con su llamada y se reutilizan en otra mascota", async ({ page }) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("emergencia"));
  const id = await registrarMascota(page, { nombre: "Luna", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}`);
  const datos = page.getByRole("region", { name: "Datos básicos" });

  // Cada «Agregar» del perfil abre su tarjeta.
  await datos.getByRole("link", { name: "Agregar contacto de emergencia" }).click();
  const nombre = page.getByLabel("Su nombre");
  const telefono = page.getByLabel("Su teléfono");
  await expect(nombre).toBeVisible();
  await expect(page.getByRole("button", { name: /^Usar los mismos/ })).toHaveCount(0);
  await sinViolaciones(page);

  // Empezado pero incompleto: dice qué falta y conserva lo escrito.
  await nombre.fill("Caro Ejemplo");
  await telefono.fill("llámame");
  await page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true }).click();
  await expect(telefono).toHaveAccessibleDescription(/Escribe su teléfono, solo con números/);
  await expect(telefono).toBeFocused();
  await expect(nombre).toHaveValue("Caro Ejemplo");
  await sinViolaciones(page);

  await telefono.fill("555 000 0101");
  await page.getByLabel(/^¿Quién es\?/).fill("Mi hermana");
  await page.getByRole("button", { name: "Agregar otro contacto" }).click();
  await page.getByLabel("Nombre del segundo").fill("Leo Ejemplo");
  await page.getByLabel("Teléfono del segundo").fill("555 000 0102");
  await expect(page.getByRole("button", { name: "Agregar otro contacto" })).toHaveCount(0);

  await abrirTarjeta(page, "Qué saber");
  await expect(page.getByRole("button", { name: /Afecciones y antecedentes/ })).toBeVisible();
  await page.getByLabel(/Cómo hay que tratarle/).fill("Se asusta con los cohetes.");
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true }).click();
  await expect(page.locator("[data-toast]")).toHaveText("Cambios guardados.");
  await expect(datos).toContainText("Se asusta con los cohetes.");
  await expect(datos).toContainText("Mi hermana");
  await expect(datos.getByRole("link", { name: "Llamar a Caro Ejemplo" })).toHaveAttribute("href", "tel:5550000101");
  await expect(datos.getByRole("link", { name: "Llamar a Leo Ejemplo" })).toBeVisible();
  await sinViolaciones(page);

  // Quitar el primero sube al segundo.
  await page.goto(`/mis-mascotas/${id}/editar?dato=contacts`);
  // En una máquina lenta, un toque antes de que la pantalla responda se pierde.
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Quitar el primer contacto" }).click();
  await expect(nombre).toHaveValue("Leo Ejemplo");
  await page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true }).click();
  await expect(page.locator("[data-toast]")).toHaveText("Cambios guardados.");
  await expect(datos.getByRole("link", { name: /^Llamar a/ })).toHaveCount(1);

  // En otra mascota no hay que escribirlo de nuevo.
  const otra = await registrarMascota(page, { nombre: "Max", especie: "Gato" });
  await page.goto(`/mis-mascotas/${otra}/editar?dato=contacts`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Usar los mismos de Luna" }).click();
  await expect(telefono).toHaveValue("555 000 0102");
  await page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true }).click();
  await expect(datos.getByRole("link", { name: "Llamar a Leo Ejemplo" })).toBeVisible();
});
