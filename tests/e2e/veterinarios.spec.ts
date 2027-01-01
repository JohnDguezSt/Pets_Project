import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { fechaEnFrase, parte, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * «Tus veterinarios» (hito 6, paso 2) contra Supabase LOCAL. Crean cuentas con
 * correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const agregar = (page: Page) => page.getByRole("button", { name: "Agregar veterinario" }).filter({ visible: true }).first();

test("agregar, ver en el perfil, cambiar el habitual y eliminar", async ({ page }, info) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("veterinarios"));
  const thor = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  await registrarMascota(page, { nombre: "Michi", especie: "Gato" });

  // Sin ninguno, el perfil invita y la ventana ya trae marcada a la mascota.
  await page.goto(`/mis-mascotas/${thor}`);
  await page.getByRole("button", { name: /Agrega a su veterinario habitual/ }).click();
  let ventana = page.getByRole("dialog", { name: "Agregar veterinario" });
  await expect(ventana.getByRole("checkbox", { name: "Thor" })).toBeChecked();
  await expect(ventana.getByRole("checkbox", { name: "Michi" })).not.toBeChecked();
  await ventana.getByRole("button", { name: "Guardar" }).click();
  await expect(ventana.getByText("Escribe el nombre para guardarlo.")).toBeVisible();
  await expect(ventana.getByLabel(/^Nombre/)).toBeFocused();

  await ventana.getByLabel(/^Nombre/).fill("Dra. Elena Prueba");
  await ventana.getByRole("button", { name: "Clínica", exact: true }).click();
  await ventana.getByLabel(/^Clínica/).fill("Clínica Ejemplo");
  await ventana.getByLabel(/^Teléfono/).fill("sin número");
  await ventana.getByRole("button", { name: "Guardar" }).click();
  await expect(ventana.getByText(/Escribe un teléfono válido/)).toBeVisible();
  // Un error no borra lo escrito.
  await expect(ventana.getByLabel(/^Clínica/)).toHaveValue("Clínica Ejemplo");
  await ventana.getByLabel(/^Teléfono/).fill("667 000 0000 ext. 5");
  await ventana.getByRole("button", { name: "Horario", exact: true }).click();
  await ventana.getByLabel(/^Horario/).fill("Lunes a sábado, 9:00 a 19:00");
  await ventana.getByRole("button", { name: "Dirección", exact: true }).click();
  await ventana.getByLabel(/^Dirección/).fill("Calle de Ejemplo 123, Centro");
  await page.screenshot({ path: info.outputPath("ventana.png") });
  await sinViolaciones(page);
  await ventana.getByRole("button", { name: "Guardar" }).click();
  await expect(ventana).toBeHidden();
  await expect(page.getByText("Veterinario guardado")).toBeVisible();
  await expect(page.getByRole("link", { name: "Llamar a Dra. Elena Prueba" })).toHaveAttribute("href", "tel:6670000000");
  await page.screenshot({ path: info.outputPath("perfil.png"), fullPage: true });

  // Del perfil a la página, y de regreso.
  await page.getByRole("link", { name: /Su veterinario habitual/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tus veterinarios" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver al perfil de Thor" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cómo llegar con Dra. Elena/ })).toHaveAttribute("href", /google\.com\/maps.*Calle/);

  // Otro como habitual de Thor: el anterior lo deja.
  await agregar(page).click();
  ventana = page.getByRole("dialog", { name: "Agregar veterinario" });
  await ventana.getByLabel(/^Nombre/).fill("dra. elena prueba");
  await ventana.getByRole("button", { name: "Guardar" }).click();
  await expect(ventana.getByText("Ya tienes un veterinario con ese nombre.")).toBeVisible();
  await ventana.getByLabel(/^Nombre/).fill("Hospital Muestra 24 h");
  for (const nombre of ["Thor", "Michi"]) await ventana.getByRole("checkbox", { name: nombre }).check();
  await ventana.getByRole("switch", { name: "Atiende urgencias" }).click();
  await ventana.getByRole("button", { name: "Guardar" }).click();
  await expect(ventana).toBeHidden();
  await expect(page.getByText("Veterinario habitual de Michi y Thor")).toBeVisible();
  await expect(page.getByText("Para urgencias")).toBeVisible();
  await expect(page.getByText("Veterinario habitual de", { exact: false })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Agregar teléfono y dirección de Hospital/ })).toBeVisible();
  await expect(page.getByText("Veterinario guardado").filter({ visible: true })).toHaveCount(0, { timeout: 10_000 });
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("pagina.png"), fullPage: true });
  await page.setViewportSize(TELEFONO);
  await page.screenshot({ path: info.outputPath("pagina-celular.png"), fullPage: true });
  await sinViolaciones(page);

  // Eliminar desde la edición.
  await page.getByRole("button", { name: "Editar Hospital Muestra 24 h" }).click();
  ventana = page.getByRole("dialog", { name: "Editar veterinario" });
  await expect(ventana.getByLabel(/^Nombre/)).toHaveValue("Hospital Muestra 24 h");
  await expect(ventana.getByRole("switch", { name: "Atiende urgencias" })).toBeChecked();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath("ventana-celular.png") });
  await ventana.getByRole("button", { name: "Eliminar" }).click();
  const confirmar = page.getByRole("dialog", { name: "¿Eliminar a Hospital Muestra 24 h?" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath("eliminar-celular.png") });
  await confirmar.getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(page.getByText("Veterinario eliminado")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hospital Muestra 24 h" })).toHaveCount(0);

  // Con otros guardados, la invitación del perfil lleva a la página.
  await page.goto(`/mis-mascotas/${thor}`);
  await expect(page.getByRole("link", { name: /Agrega a su veterinario habitual/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath("perfil-celular.png"), fullPage: true });
});

test("lo escrito en una vacuna se recuerda y se sugiere en un documento", async ({ page }, info) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("sugerencias"));
  const id = await registrarMascota(page, { nombre: "Copo", especie: "Conejo" });

  await page.goto("/agenda");
  await expect(page.getByRole("link", { name: "Tus veterinarios" }).filter({ visible: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("agenda.png"), fullPage: true });
  await page.getByRole("link", { name: "Tus veterinarios" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Guarda a su veterinario una sola vez" })).toBeVisible();
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("vacio.png"), fullPage: true });

  await page.goto(`/mis-mascotas/${id}/registrar/vacuna`);
  await parte(page, "¿Cuál le pusieron?");
  await page.getByRole("combobox", { name: "Vacuna" }).fill("Mixomatosis");
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", "2026-03-12");
  await parte(page, "Clínica o veterinario");
  const clinica = page.getByRole("combobox", { name: /Clínica o veterinario/ });
  await clinica.fill("Veterinaria Ficticia");
  await expect(page.getByRole("option", { name: /Usar «Veterinaria Ficticia».*Lo recordaremos/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath("nuevo.png") });
  await page.getByRole("option", { name: /Usar «Veterinaria Ficticia»/ }).click();
  await expect(clinica).toHaveValue("Veterinaria Ficticia");
  await page.getByRole("button", { name: /Guardar/ }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}(\\?|$)`));

  await page.goto(`/mis-mascotas/${id}/documentos/nuevo`);
  // Los archivos se eligen cuando la página ya responde.
  await page.waitForLoadState("networkidle");
  const hoja = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#5b3fc4" } }).jpeg().toBuffer();
  // Un archivo puesto antes de que la pantalla responda se pierde.
  await page.waitForLoadState("networkidle");
  await page.getByTestId("document-files").first().setInputFiles({ name: "receta.jpg", mimeType: "image/jpeg", buffer: hoja });
  await parte(page, "Veterinario o clínica");
  // Los guardados se eligen con un toque.
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("sugerencia.png") });
  await page.getByRole("group", { name: "Tus veterinarios" }).getByRole("button", { name: "Veterinaria Ficticia" }).click();
  await expect(page.getByRole("button", { name: "Veterinario o clínica: Veterinaria Ficticia" })).toBeVisible();
});
