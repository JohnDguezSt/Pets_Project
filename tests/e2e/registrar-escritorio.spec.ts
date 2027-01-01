import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { abrirTarjeta, sinViolaciones } from "./helpers/mascotas";

/* «Nueva mascota» y «Editar» en escritorio: todo en una página, contra Supabase LOCAL. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "La página única es solo de escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const foto = async (color: string) => ({
  name: "foto.jpg",
  mimeType: "image/jpeg",
  buffer: await sharp({ create: { width: 1200, height: 800, channels: 3, background: color } })
    .jpeg()
    .toBuffer(),
});

test("registrar en una página: la tarjeta se arma, la foto va incluida y «¡Listo!» es un aviso", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("una-pagina"));
  await page.goto("/mis-mascotas/nueva");
  await expect(page.getByRole("heading", { level: 1, name: "Nueva mascota" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Seguir" })).toBeHidden();
  await sinViolaciones(page);

  // Sin datos: se marca lo que falta y no se envía.
  await page.getByRole("button", { name: "Guardar mascota" }).filter({ visible: true }).click();
  const nombre = page.getByLabel("Nombre").filter({ visible: true });
  await expect(nombre).toBeFocused();
  await expect(nombre).toHaveAccessibleDescription(/Escribe su nombre\./);
  await sinViolaciones(page);

  await nombre.fill("Kira");
  await page.getByRole("radio", { name: "Perro", exact: true }).check();
  await page.getByRole("combobox", { name: /^Raza/ }).fill("malamute");
  await page.getByRole("option", { name: "Alaskan malamute" }).click();
  await abrirTarjeta(page, "Nacimiento");
  await sinViolaciones(page);
  await page.getByRole("radio", { name: "Año", exact: true }).check();
  await page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true }).fill("21");

  // Lo que rechaza el servidor deja todo lo escrito, también la foto.
  await page.getByTestId("form-photo").setInputFiles(await foto("#c87828"));
  const ventana = page.getByRole("dialog", { name: "Encuadrar foto" });
  await expect(ventana.getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
  await sinViolaciones(page);
  await ventana.getByRole("button", { name: "Usar foto" }).click();
  await expect(ventana).toBeHidden();
  await expect(page.getByRole("button", { name: "Cambiar o encuadrar foto" })).toBeVisible();
  await page.getByRole("button", { name: "Guardar mascota" }).filter({ visible: true }).click();
  const anio = page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true });
  await expect(anio).toHaveAccessibleDescription(/Escribe el año con cuatro cifras/);
  await expect(anio).toBeFocused();
  await expect(nombre).toHaveValue("Kira");

  // El año de la cuenta, que en la noche de fin de año no es el de UTC.
  const esteAnio = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan", year: "numeric" }).format(new Date()));
  await anio.fill(String(esteAnio - 3));
  await expect(page.getByText("Unos 3 años")).toBeVisible();
  // Enter guarda, como en cualquier formulario.
  await anio.press("Enter");
  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}\?aviso=alta$/);
  await expect(page.getByRole("img", { name: "Foto de Kira" })).toBeVisible();
  await expect(page.getByRole("main").getByText(/Alaskan malamute$/).filter({ visible: true })).toBeVisible();
  const aviso = page.getByRole("status").filter({ hasText: "¡Listo! Kira ya está en Mis mascotas" });
  await expect(aviso.getByRole("link", { name: "Registrar vacuna" })).toBeVisible();
  await sinViolaciones(page);
  await aviso.getByRole("button", { name: "Cerrar aviso" }).click();
  await expect(aviso).toBeHidden();
  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}$/);

  // Registrar otra: la página llega vacía.
  await page.getByRole("link", { name: "Mis mascotas" }).first().click();
  await page.getByRole("link", { name: "Registrar mascota" }).first().click();
  await expect(nombre).toHaveValue("");
  await expect(page.getByRole("button", { name: "Agregar foto" }).filter({ visible: true })).toBeVisible();
});

test("editar en una página: cambia los datos y la foto en un solo guardado", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("editar-pagina"));
  await page.goto("/mis-mascotas/nueva");
  await page.getByLabel("Nombre").filter({ visible: true }).fill("Nala");
  await page.getByRole("radio", { name: "Gato", exact: true }).check();
  await page.getByTestId("form-photo").setInputFiles(await foto("#2878c8"));
  await page.getByRole("button", { name: "Usar foto" }).click();
  await page.getByRole("button", { name: "Guardar mascota" }).filter({ visible: true }).click();
  const imagen = page.getByRole("img", { name: "Foto de Nala" });
  const antes = (await imagen.getAttribute("src"))!;
  const perfil = new URL(page.url()).pathname;

  // Reencuadrar reemplaza la guardada: no quedan dos.
  await page.goto(`${perfil}/editar`);
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Cambiar o encuadrar foto" }).click();
  await page.getByRole("button", { name: "Acercar más" }).click();
  await page.getByRole("button", { name: "Usar foto" }).click();
  await expect(page.getByText("Se guarda junto con los demás cambios.").filter({ visible: true })).toBeVisible();
  await abrirTarjeta(page, "Sexo");
  await page.getByRole("radio", { name: "Hembra" }).check();
  await page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true }).click();
  await expect(page.locator("[data-toast]")).toHaveText("Cambios guardados.");
  await expect(page.getByRole("main").getByText(/Hembra$/).filter({ visible: true })).toBeVisible();
  await expect(imagen).toHaveCount(1);
  await expect(imagen).not.toHaveAttribute("src", antes);
  await expect.poll(async () => (await page.request.get(antes)).ok()).toBe(false);

  // Despedirla sigue a la mano, bajo la tarjeta; «Cancelar» regresa sin guardar.
  await page.goto(`${perfil}/editar`);
  await page.getByRole("button", { name: "¿Nala ya no está contigo?" }).click();
  await expect(page.getByRole("dialog", { name: "¿Qué pasó con Nala?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Nombre").filter({ visible: true }).fill("Otra");
  await page.getByRole("link", { name: "Cancelar" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nala" })).toBeVisible();
});
