import { expect, test } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { elegir, elegirFecha, enPaso, nombreDeMes, omitir, registrarMascota, seguir, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Mis mascotas y registrar mascota (por pasos) contra Supabase LOCAL. Crean
 * cuentas con correo, así que corren solo en el proyecto de escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

/** Hoy en Mazatlán, como lo ve la persona. */
function hoyEnMazatlan() {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" })
    .format(new Date())
    .split("-")
    .map(Number);
  return { year: year!, month: month!, day: day! };
}

test("alta mínima por pasos: nombre y especie, omite foto y llega a «¡Listo!»", async ({ page }) => {
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("mascota-minima"));

  await page.goto("/mis-mascotas");
  await expect(page.getByRole("heading", { name: "Tu primera mascota" })).toBeVisible();
  await sinViolaciones(page);

  await page.getByRole("link", { name: "Registrar mascota" }).first().click();
  await expect(page).toHaveURL(/\/mis-mascotas\/nueva$/);
  await expect(page.getByRole("heading", { level: 1, name: "¿Quién es?" })).toBeVisible();
  await enPaso(page, 1);
  await sinViolaciones(page);

  // Enter en el nombre avanza (con validación), no guarda a medias.
  await page.getByLabel("Nombre").filter({ visible: true }).fill("  Luna  ");
  await page.getByRole("radio", { name: "Gato", exact: true }).check();
  await page.getByLabel("Nombre").filter({ visible: true }).press("Enter");
  await expect(page.locator("p").filter({ hasText: "Paso 2 de 5", visible: true })).toBeFocused();
  await expect(page).toHaveURL(/\/mis-mascotas\/nueva$/);
  await sinViolaciones(page);

  // «Paso anterior» conserva lo escrito.
  await page.getByRole("button", { name: "Paso anterior" }).click();
  await expect(page.getByLabel("Nombre").filter({ visible: true })).toHaveValue("  Luna  ");
  await seguir(page, 2);
  await omitir(page, 3);
  await sinViolaciones(page);
  await seguir(page, 4);
  await seguir(page, 5);

  // Paso 5: la foto se puede dejar para después; todo se guarda al final.
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Por ahora no" }).click();

  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}\/listo\?aviso=alta$/);
  await expect(page.getByRole("heading", { level: 1, name: "¡Listo!" })).toBeVisible();
  await expect(page.getByText("Luna ya está en Mis mascotas.")).toBeVisible();
  await sinViolaciones(page);

  await page.getByRole("link", { name: "Volver a Mis mascotas" }).click();
  const lista = page.getByRole("list", { name: "Tus animales" });
  await expect(lista.getByRole("heading")).toHaveCount(1);
  await expect(lista.getByRole("heading", { name: "Luna" })).toBeVisible();
  await expect(lista).not.toContainText("Edad sin registrar");
  await sinViolaciones(page);

  // Registrar otra: el formulario llega vacío, sin lo escrito la vez anterior.
  await page.getByRole("link", { name: "Registrar mascota" }).first().click();
  await expect(page.getByLabel("Nombre").filter({ visible: true })).toHaveValue("");
  await expect(page.getByRole("radio", { name: "Gato", exact: true })).not.toBeChecked();
});

test("alta completa: especie de la lista, dudosa, con fecha parcial y datos opcionales", async ({ page }) => {
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("mascota-completa"));
  await page.goto("/mis-mascotas/nueva");

  await page.getByLabel("Nombre").filter({ visible: true }).fill("Toto");
  await page.getByRole("radio", { name: "Otra especie" }).check();
  await elegir(page, "Elige la especie", "Hurón");
  await page.getByLabel("No estoy seguro de la especie exacta").filter({ visible: true }).check();
  await page.getByRole("button", { name: "Seguir" }).click();

  const hoy = hoyEnMazatlan();
  await page.getByRole("radio", { name: "Mes y año" }).check();
  await elegir(page, "Mes", nombreDeMes(hoy.month));
  await page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true }).fill(String(hoy.year - 2));
  await page.getByRole("button", { name: "Seguir" }).click();

  await page.getByRole("radio", { name: "Macho" }).check();
  await page.getByRole("group", { name: "¿Está esterilizado?" }).getByRole("radio", { name: "Sí" }).check();
  await sinViolaciones(page);
  await seguir(page, 4);
  await seguir(page, 5);
  await page.getByRole("button", { name: "Por ahora no" }).click();

  await expect(page).toHaveURL(/\/listo\?aviso=alta$/);
  await page.goto("/mis-mascotas");
  // Nació en este mes: su festejo se abre solo, un momento después de cargar, y tapa la página.
  const fiesta = page.getByRole("dialog", { name: "¡Es el mes de Toto!" });
  await expect(fiesta).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fiesta).toBeHidden();
  const lista = page.getByRole("list", { name: "Tus animales" });
  await expect(lista).toContainText("Unos 2 años");
  await page.getByRole("button", { name: "Lista" }).click();
  await expect(lista).toContainText("Hurón, especie por confirmar");
});

test("errores: el paso 1 no avanza sin datos y el servidor devuelve al paso con el error", async ({ page }) => {
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("mascota-errores"));
  await page.goto("/mis-mascotas/nueva");

  await page.getByRole("button", { name: "Seguir" }).click();
  const nombre = page.getByLabel("Nombre").filter({ visible: true });
  await expect(nombre).toBeFocused();
  await expect(nombre).toHaveAttribute("aria-invalid", "true");
  await expect(nombre).toHaveAccessibleDescription(/Escribe su nombre\./);
  await expect(page.getByRole("group", { name: "¿Qué animal es?" })).toHaveAccessibleDescription(/Elige una especie/);
  await expect(page.getByText("Paso 1 de 5").filter({ visible: true })).toBeVisible();
  await sinViolaciones(page);

  // Fecha futura: la rechaza el servidor al guardar y vuelve al paso 2 con lo escrito.
  await nombre.fill("Kira");
  await page.getByRole("radio", { name: "Perro", exact: true }).check();
  await page.getByRole("button", { name: "Seguir" }).click();
  await page.getByRole("radio", { name: "Fecha exacta" }).check();
  const hoy = hoyEnMazatlan();
  // El calendario no deja elegir días futuros…
  await page.getByLabel("Fecha", { exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("button", { name: "Mes siguiente" })).toBeDisabled();
  await page.keyboard.press("Escape");
  // …y si alguien manipula el envío, el servidor rechaza la fecha y vuelve al paso 2.
  await elegirFecha(page, "Fecha", `${hoy.year - 1}-01-15`);
  await seguir(page, 3);
  await seguir(page, 4);
  await seguir(page, 5);
  // En el momento del envío: antes, la tarjeta viva podría volver a pintar el campo con la fecha buena.
  await page.locator('input[name="birth_day"]').evaluate((input, futuro) => {
    window.addEventListener("submit", () => ((input as HTMLInputElement).value = futuro), { capture: true, once: true });
  }, `${hoy.year + 1}-01-15`);
  await page.getByRole("button", { name: "Por ahora no" }).click();

  const fecha = page.getByLabel("Fecha", { exact: true }).filter({ visible: true });
  await expect(fecha).toBeFocused();
  await expect(fecha).toHaveAccessibleDescription(/no puede ser posterior a hoy/);
  await expect(page.getByText("Paso 2 de 5").filter({ visible: true })).toBeVisible();

  // Año incompleto.
  await page.getByRole("radio", { name: "Año", exact: true }).check();
  await page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true }).fill("21");
  await seguir(page, 3);
  await seguir(page, 4);
  await seguir(page, 5);
  await page.getByRole("button", { name: "Por ahora no" }).click();
  const anio = page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true });
  await expect(anio).toBeFocused();
  await expect(anio).toHaveAccessibleDescription(/cuatro cifras/);

  // Lo del paso 1 sigue ahí.
  await page.getByRole("button", { name: "Paso anterior" }).click();
  await expect(page.getByLabel("Nombre").filter({ visible: true })).toHaveValue("Kira");
  await expect(page.getByRole("radio", { name: "Perro", exact: true })).toBeChecked();
  await page.getByRole("button", { name: "Seguir" }).click();

  // Corregido, se guarda.
  await anio.fill(String(hoy.year - 3));
  await seguir(page, 3);
  await seguir(page, 4);
  await seguir(page, 5);
  await page.getByRole("button", { name: "Por ahora no" }).click();
  await expect(page).toHaveURL(/\/listo\?aviso=alta$/);
  await page.goto("/mis-mascotas");
  await expect(page.getByRole("list", { name: "Tus animales" })).toContainText("Unos 3 años");
});

test("otra cuenta no ve el animal, ni siquiera con su identificador", async ({ browser }) => {
  const contextoA = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const a = await contextoA.newPage();
  await crearCuentaConfirmada(a, correoDePrueba("tutor-a"));
  const id = await registrarMascota(a, { nombre: "Secreto", especie: "Conejo" });

  const contextoB = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const b = await contextoB.newPage();
  await crearCuentaConfirmada(b, correoDePrueba("tutor-b"));
  await b.goto("/mis-mascotas");
  await expect(b.getByRole("heading", { name: "Tu primera mascota" })).toBeVisible();
  await expect(b.getByText("Secreto")).toHaveCount(0);

  for (const ruta of [`/mis-mascotas/${id}/foto`, `/mis-mascotas/${id}/listo`]) {
    await b.goto(ruta);
    await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
    await expect(b.getByText("Secreto")).toHaveCount(0);
  }

  await contextoA.close();
  await contextoB.close();
});

test("sin sesión, registrar mascota manda a entrar y luego regresa", async ({ page }) => {
  await page.goto("/mis-mascotas/nueva");
  await expect(page).toHaveURL(/\/entrar\?siguiente=%2Fmis-mascotas%2Fnueva$/);
});
