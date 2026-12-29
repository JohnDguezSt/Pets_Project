import { expect, test, type Page } from "@playwright/test";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { abrirTarjeta, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/* «¿Salir sin guardar?», contra Supabase LOCAL. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const aviso = (page: Page) => page.getByRole("dialog", { name: "¿Salir sin guardar?" });
const seguir = async (page: Page) => {
  await aviso(page).getByRole("button", { name: "Seguir editando" }).click();
  await expect(aviso(page)).toBeHidden();
};
const salir = (page: Page) => aviso(page).getByRole("button", { name: "Salir sin guardar" }).click();

test("editar mascota: pregunta en enlaces, menú y atrás solo si algo cambió, y no después de guardar", async ({ page }) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("sin-guardar"));
  const id = await registrarMascota(page, { nombre: "Hela", especie: "Perro" });
  const perfil = new RegExp(`/mis-mascotas/${id}$`);
  const editar = new RegExp(`/mis-mascotas/${id}/editar$`);
  const irAEditar = async () => {
    await page.goto(`/mis-mascotas/${id}`);
    await page.locator(`a[href="/mis-mascotas/${id}/editar"]`).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(editar);
    await expect(nombre).toBeVisible();
  };
  const nombre = page.getByLabel(/^(Su nombre|Nombre|¿Cómo se llama)/).filter({ visible: true }).first();
  const agenda = page.getByRole("link", { name: "Agenda", exact: true }).filter({ visible: true });
  const cancelar = page.getByRole("link", { name: "Cancelar" }).filter({ visible: true });

  // Sin cambios no pregunta, tampoco si se escribió y se dejó como estaba.
  await irAEditar();
  await nombre.fill("Hela Dos");
  await nombre.fill("Hela");
  await cancelar.click();
  await expect(page).toHaveURL(perfil);
  await expect(aviso(page)).toBeHidden();

  // El menú: quedarse conserva lo escrito y salir va a donde se tocó.
  await irAEditar();
  await nombre.fill("Hela Dos");
  await agenda.click();
  await expect(aviso(page)).toBeVisible();
  await sinViolaciones(page);
  await expect(page).toHaveURL(editar);
  await seguir(page);
  await expect(nombre).toHaveValue("Hela Dos");
  await agenda.click();
  await salir(page);
  await expect(page).toHaveURL(/\/agenda$/);
  await expect(aviso(page)).toBeHidden();

  // El botón de atrás, dos veces seguidas, y cancelar.
  await irAEditar();
  await nombre.fill("Hela Tres");
  await page.goBack();
  await expect(aviso(page)).toBeVisible();
  await expect(page).toHaveURL(editar);
  await seguir(page);
  await expect(nombre).toHaveValue("Hela Tres");
  await cancelar.click();
  await expect(aviso(page)).toBeVisible();
  await seguir(page);
  await page.goBack();
  await salir(page);
  await expect(page).toHaveURL(perfil);
  await expect(page.getByRole("heading", { name: "Hela", exact: true }).filter({ visible: true }).first()).toBeVisible();

  // Recargar: pregunta el navegador.
  await irAEditar();
  await nombre.fill("Hela Cuatro");
  const pregunta = page.waitForEvent("dialog");
  await page.evaluate(() => void setTimeout(() => location.reload(), 0));
  const dialogo = await pregunta;
  expect(dialogo.type()).toBe("beforeunload");
  await dialogo.dismiss();
  await expect(nombre).toHaveValue("Hela Cuatro");

  // Al guardar no pregunta, ni después.
  await page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}(\\?.*)?$`));
  await expect(page.getByText("Hela Cuatro").filter({ visible: true }).first()).toBeVisible();
  await agenda.click();
  await expect(page).toHaveURL(/\/agenda$/);
  await expect(aviso(page)).toBeHidden();
});

test("editar mascota: los antecedentes se abren encima y lo escrito sigue ahí", async ({ page }) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("antecedentes-encima"));
  const id = await registrarMascota(page, { nombre: "Hela", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}/editar`);
  await abrirTarjeta(page, "Emergencia");
  await page.getByLabel("Su nombre").fill("Caro Ejemplo");
  await page.getByLabel("Su teléfono").fill("555 000 0101");
  await abrirTarjeta(page, "Qué saber");
  const especial = page.getByLabel(/^¿Cómo hay que tratarle/).filter({ visible: true }).first();
  await especial.fill("Le asustan los cohetes");

  await page.getByRole("button", { name: /Afecciones y antecedentes/ }).click();
  const ventana = page.getByRole("dialog", { name: /Afecciones y antecedentes/ });
  await expect(ventana).toBeVisible();
  await sinViolaciones(page);

  // Anotar uno no toca el formulario de atrás; dejarlo a medias pregunta.
  await ventana.getByRole("button", { name: /Agregar/ }).first().click();
  const nuevo = page.getByRole("dialog", { name: "Agregar antecedente" });
  await nuevo.getByRole("combobox").first().fill("Otitis");
  await nuevo.getByRole("button", { name: "Cancelar" }).click();
  await seguir(page);
  await nuevo.getByRole("button", { name: "Guardar" }).click();
  await expect(ventana.getByRole("heading", { name: "Otitis" })).toBeVisible();
  await expect(aviso(page)).toBeHidden();
  await ventana.getByRole("button", { name: "Seguir editando" }).click();
  await expect(ventana).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}/editar$`));
  await expect(especial).toHaveValue("Le asustan los cohetes");
  await page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}(\\?.*)?$`));
  await expect(page.getByText("Caro Ejemplo").filter({ visible: true }).first()).toBeVisible();
});

test("en el teléfono, una ventana pregunta al tocar fuera, con la X, «Cancelar» y atrás; al salir se vacía", async ({ page }) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("ventana-sin-guardar"));
  const id = await registrarMascota(page, { nombre: "Hela", especie: "Perro" });
  await page.setViewportSize(TELEFONO);
  await page.goto("/mis-mascotas");
  await page.locator(`a[href="/mis-mascotas/${id}"]`).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}$`));
  await page.getByRole("link", { name: /Su peso.*Agregar/ }).click();
  const ventana = page.getByRole("dialog", { name: /Hela/ });
  const peso = ventana.getByRole("textbox", { name: "Peso", exact: true });

  // Vacía se cierra sin preguntar.
  await expect(peso).toBeVisible();
  await page.mouse.click(200, 8);
  await expect(ventana).toBeHidden();

  await page.getByRole("link", { name: /Su peso.*Agregar/ }).click();
  await peso.fill("12.1");
  for (const cerrar of [
    () => page.mouse.click(200, 8),
    () => ventana.getByRole("button", { name: "Cerrar" }).click(),
    () => ventana.getByRole("button", { name: "Cancelar" }).filter({ visible: true }).click(),
    () => page.keyboard.press("Escape"),
    () => page.goBack(),
  ]) {
    await cerrar();
    await expect(aviso(page)).toBeVisible();
    await seguir(page);
    await expect(ventana).toBeVisible();
    await expect(peso).toHaveValue("12.1");
  }
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}$`));

  await ventana.getByRole("button", { name: "Cerrar" }).click();
  await salir(page);
  await expect(ventana).toBeHidden();
  await page.getByRole("link", { name: /Su peso.*Agregar/ }).click();
  await expect(peso).toHaveValue("");
});

test("rutina: abrir una parte de la frase no cuenta; cambiarla sí", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("rutina-sin-guardar"));
  const id = await registrarMascota(page, { nombre: "Hela", especie: "Perro" });
  const abrir = async () => {
    await page.goto(`/mis-mascotas/${id}?vista=dia&rutina=1`);
    await ventana.getByRole("button", { name: "Paseo" }).click();
  };
  const ventana = page.getByRole("dialog").filter({ hasNotText: "¿Salir sin guardar?" });
  await abrir();
  await ventana.getByRole("button", { name: "todos los días" }).click();
  await page.keyboard.press("Escape");
  await expect(ventana).toBeHidden();
  await expect(aviso(page)).toBeHidden();

  await abrir();
  await ventana.getByRole("button", { name: "todos los días" }).click();
  await ventana.getByRole("group", { name: "¿Cada cuándo?" }).getByRole("button").nth(1).click();
  await ventana.getByRole("button", { name: "Cerrar" }).click();
  await seguir(page);
  await ventana.getByRole("button", { name: "Guardar" }).click();
  await expect(ventana).toBeHidden();
  await expect(aviso(page)).toBeHidden();
});
