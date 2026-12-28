import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { elegirFecha, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/* Registrar en una ventana sobre el perfil (escritorio), contra Supabase LOCAL. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "La ventana es solo de escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const ventana = (page: Page) => page.getByRole("dialog", { name: "Registrar para Nala" });
const abrir = async (page: Page) => {
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Vacuna", exact: true }).click();
};

async function perfil(page: Page, prefijo: string) {
  await crearCuentaConfirmada(page, correoDePrueba(prefijo));
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  return id;
}

test("vacuna, peso y nota se registran sin salir del perfil", async ({ page }) => {
  const id = await perfil(page, "ventana");
  await abrir(page);
  await sinViolaciones(page);

  // El servidor marca lo que falta y conserva lo escrito.
  await ventana(page).getByLabel(/Clínica o veterinario/).fill("Clínica Patitas");
  await ventana(page).getByRole("button", { name: "Guardar vacuna" }).click();
  const nombre = ventana(page).getByRole("combobox", { name: "Vacuna" });
  await expect(nombre).toBeFocused();
  await expect(ventana(page).getByLabel(/Clínica o veterinario/)).toHaveValue("Clínica Patitas");
  await nombre.fill("rab");
  await page.getByRole("option", { name: "Rabia" }).click();
  await elegirFecha(page, "¿Cuándo se la pusieron?", "2026-03-12");
  await elegirFecha(page, /^Próxima fecha/, "2027-03-12");

  // Cambiar de pestaña o cerrar sin querer no borra lo escrito.
  await ventana(page).getByRole("button", { name: "Peso", exact: true }).click();
  await expect(ventana(page).getByRole("button", { name: "Guardar peso" })).toBeVisible();
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(ventana(page)).toBeHidden();
  await abrir(page);
  await expect(nombre).toHaveValue("Rabia");
  await ventana(page).getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Vacuna guardada." })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}\\?aviso=vacuna$`));
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText("Rabia");

  // Las invitaciones del Resumen abren la misma ventana.
  await page.getByRole("link", { name: /Su peso.*Agregar/ }).click();
  await ventana(page).getByRole("textbox", { name: "Peso", exact: true }).fill("12.1");
  await ventana(page).getByRole("button", { name: "Guardar peso" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Peso guardado." })).toBeVisible();
  await expect(ventana(page)).toBeHidden();

  // Después de guardar empieza vacía, y recuerda el peso anterior.
  await abrir(page);
  await expect(nombre).toHaveValue("");
  await ventana(page).getByRole("button", { name: "Peso", exact: true }).click();
  await expect(ventana(page).getByText(/^El anterior fue 12\.1 kg, el /)).toBeVisible();
  await ventana(page).getByRole("button", { name: "Nota", exact: true }).click();
  await ventana(page).getByLabel("¿Qué pasó?").fill("Comió menos.");
  await ventana(page).getByRole("button", { name: "¿No sabes el día? Usa solo mes o año" }).click();
  await expect(ventana(page).getByRole("combobox", { name: "Mes" })).toBeVisible();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Cancelar" }).click();
  await expect(ventana(page)).toBeHidden();
  await abrir(page);
  await ventana(page).getByRole("button", { name: "Nota", exact: true }).click();
  await expect(ventana(page).getByLabel("¿Qué pasó?")).toHaveValue("");
  await ventana(page).getByLabel("¿Qué pasó?").fill("Comió menos.");
  await ventana(page).getByRole("button", { name: "Guardar nota" }).click();
  await expect(page.getByRole("link", { name: /Última nota.*Comió menos/ })).toBeVisible();

  // El tratamiento conserva su página.
  await abrir(page);
  await ventana(page).getByRole("link", { name: "Tratamiento" }).click();
  await expect(page).toHaveURL(new RegExp(`${id}/registrar/tratamiento$`));
  await expect(ventana(page)).toBeHidden();
});

test("documento: se sueltan o eligen las hojas y queda en su pestaña", async ({ page }) => {
  const id = await perfil(page, "ventana-documento");
  await page.getByRole("tab", { name: "Documentos" }).click();
  await page.getByRole("button", { name: "Agregar documento" }).click();
  await expect(ventana(page).getByRole("radio", { name: "Cartilla" })).toBeChecked();
  await ventana(page).getByRole("radio", { name: "Receta" }).check();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Guardar documento" }).click();
  await expect(ventana(page).getByRole("alert").or(ventana(page).locator("[data-form-message]"))).toBeVisible();

  const buffer = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#5b3fc4" } }).jpeg().toBuffer();
  const datos = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "receta.jpg", { type: "image/jpeg" }));
    return data;
  }, [...buffer]);
  await ventana(page).getByRole("button", { name: /Arrastra aquí/ }).dispatchEvent("drop", { dataTransfer: datos });
  await expect(ventana(page).getByRole("button", { name: "Hoja 1" })).toBeEnabled();
  await sinViolaciones(page);
  await ventana(page).getByLabel(/^Nombre/).fill("Receta de Nala");
  await ventana(page).getByRole("button", { name: "Guardar documento" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`${id}\\?vista=documentos&documento=`));
  await expect(page.getByRole("status").filter({ hasText: "Documento guardado." })).toBeVisible();
  await expect(page.getByRole("button", { name: /Receta de Nala/ })).toBeVisible();
});

test("en el teléfono abre la misma ventana, desde abajo", async ({ page }) => {
  await perfil(page, "ventana-telefono");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Registro rápido" }).click();
  await page.getByRole("dialog", { name: "¿Qué quieres registrar?" }).getByRole("link", { name: "Peso" }).click();
  await expect(ventana(page).getByRole("button", { name: "Guardar peso" })).toBeVisible();
  await expect.poll(async () => {
    const caja = (await ventana(page).boundingBox())!;
    return Math.round(caja.y + caja.height);
  }).toBe(844);
  await sinViolaciones(page);
});
