import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { abrirTarjeta, elegir, elegirFecha, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Perfil y edición contra Supabase LOCAL. Crean cuentas con correo, así que
 * corren solo en el proyecto de escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

/** Registra un animal con nombre y especie rápida; devuelve su identificador. */
const registrar = (page: Page, nombre: string, especie: string) => registrarMascota(page, { nombre, especie });

const datos = (page: Page) => page.getByRole("region", { name: "Datos básicos" });

test("perfil: muestra lo registrado y ofrece completar lo que falta", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("perfil"));
  await registrar(page, "Luna", "Gato");

  await page.goto("/mis-mascotas");
  await page.getByRole("link", { name: /Luna/ }).click();
  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Luna" })).toBeVisible();
  await expect(datos(page)).not.toContainText("Edad");
  await expect(page.getByRole("link", { name: "Agregar nacimiento" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Agregar sexo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Agregar esterilización" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Agregar raza" })).toBeVisible();
  // En el teléfono van al final del Resumen; en las otras pestañas sobran.
  const escritorio = page.viewportSize()!;
  await page.setViewportSize(TELEFONO);
  await expect(datos(page)).toBeVisible();
  await page.getByRole("tab", { name: "Fotos" }).click();
  await expect(datos(page)).toBeHidden();
  await page.getByRole("tab", { name: "Resumen" }).click();
  await sinViolaciones(page);
  await page.setViewportSize(escritorio);
  await sinViolaciones(page);

  await page.getByRole("link", { name: "Mis mascotas" }).first().click();
  await expect(page).toHaveURL(/\/mis-mascotas$/);
});

test("editar: el formulario llega con los datos y los cambios se ven en el perfil", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("editar"));
  const totoId = await registrar(page, "Toto", "Perro");
  await page.goto(`/mis-mascotas/${totoId}`);

  await page.getByRole("link", { name: "Editar datos" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Editar a Toto" })).toBeVisible();
  await expect(page.getByLabel("Nombre").filter({ visible: true })).toHaveValue("Toto");
  await expect(page.getByRole("radio", { name: "Perro", exact: true })).toBeChecked();
  await abrirTarjeta(page, "Sexo");
  await expect(page.getByRole("group", { name: "¿Es hembra o macho?" }).getByRole("radio", { name: "No lo sé" })).not.toBeChecked();
  await sinViolaciones(page);

  // Cambiar a una especie de la lista, con fecha exacta y datos opcionales.
  await page.getByLabel("Nombre").filter({ visible: true }).fill("Toto Grande");
  await page.getByRole("radio", { name: "Otra especie" }).check();
  await elegir(page, "Elige la especie", "Hurón");
  await page.getByRole("radio", { name: "Hembra" }).check();
  await page.getByRole("group", { name: "¿Está esterilizada?" }).getByRole("radio", { name: "No", exact: true }).check();
  await abrirTarjeta(page, "Nacimiento");
  await page.getByRole("radio", { name: "Fecha exacta", exact: true }).check();
  await elegirFecha(page, "Fecha", "2023-03-15");
  await page.getByRole("button", { name: "Guardar cambios" }).click();

  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}$/);
  await expect(page.locator("[data-toast]")).toHaveText(/Cambios guardados\./);
  // El aviso flota sin empujar la foto ni tapar el menú, se va solo y no vuelve al recargar.
  const aviso = (await page.locator("[data-toast]").boundingBox())!;
  const menu = (await page.getByRole("navigation", { name: "Principal" }).filter({ visible: true }).boundingBox())!;
  const separados = aviso.y + aviso.height <= menu.y || aviso.x >= menu.x + menu.width;
  expect(separados).toBe(true);
  await expect(page.locator("[data-toast]")).toHaveCount(0, { timeout: 9000 });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Toto Grande" })).toBeVisible();
  await expect(page.locator("[data-toast]")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Toto Grande" })).toBeVisible();
  // Bajo el nombre ya no va «especie · edad» (la edad está en su bloque); la especie se comprueba al editar.
  await expect(page.getByText(/^Hurón · /)).toHaveCount(0);
  await expect(datos(page)).toContainText("Nacimiento15 mar 2023");
  // El sexo va en su gafete, junto a la edad; ya no se repite en sus datos.
  await expect(page.getByRole("main").getByText("Hembra", { exact: true })).toBeVisible();
  await expect(datos(page)).not.toContainText("Sexo");
  await expect(datos(page)).toContainText("EsterilizadaNo");
  await sinViolaciones(page);

  // Al volver a editar, la especie de la lista y la fecha siguen cargadas.
  await page.getByRole("link", { name: "Editar datos" }).first().click();
  await expect(page.getByRole("radio", { name: "Otra especie" })).toBeChecked();
  await expect(page.getByLabel("Elige la especie").filter({ visible: true })).toHaveText("Hurón");
  await expect(page.locator('input[name="taxon_listed"]')).toHaveValue(/[0-9a-f-]{36}/);
  await abrirTarjeta(page, "Nacimiento 15 mar 2023");
  await expect(page.getByLabel("Fecha", { exact: true }).filter({ visible: true })).toHaveText("15 mar 2023");
  await expect(page.locator('input[name="birth_day"]')).toHaveValue("2023-03-15");

  // Pasar a «solo mes y año» guarda la fecha con esa precisión.
  await page.getByRole("radio", { name: "Mes y año", exact: true }).check();
  await elegir(page, "Mes", "Junio");
  await page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true }).fill("2022");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(datos(page)).toContainText("Nacimientojunio de 2022");

  // El botón de volver regresa al perfil sin cambios.
  await page.getByRole("link", { name: "Editar datos" }).first().click();
  await page.getByLabel("Nombre").filter({ visible: true }).fill("No se guarda");
  await page.getByRole("link", { name: "Volver al perfil" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Toto Grande" })).toBeVisible();
});

test("editar: los errores se explican y conservan lo escrito", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("editar-errores"));
  const id = await registrar(page, "Kira", "Conejo");
  await page.goto(`/mis-mascotas/${id}/editar`);

  await page.getByLabel("Nombre").filter({ visible: true }).fill("");
  await abrirTarjeta(page, "Nacimiento");
  await page.getByRole("radio", { name: "Año", exact: true }).check();
  await page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true }).fill("1850");
  await page.getByRole("button", { name: "Guardar cambios" }).click();

  const nombre = page.getByLabel("Nombre").filter({ visible: true });
  await expect(nombre).toBeFocused();
  await expect(nombre).toHaveAccessibleDescription(/Escribe su nombre\./);
  await expect(page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true })).toHaveValue("1850");
  await expect(page.getByRole("textbox", { name: "Año", exact: true }).filter({ visible: true })).toHaveAccessibleDescription(/1900 en adelante/);
  await expect(page.getByRole("radio", { name: "Conejo", exact: true })).toBeChecked();
  await sinViolaciones(page);

  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("heading", { level: 1, name: "Kira" })).toBeVisible();
});

test("otra cuenta no ve ni edita el animal, aunque tenga el enlace", async ({ browser }) => {
  const contextoA = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const a = await contextoA.newPage();
  await crearCuentaConfirmada(a, correoDePrueba("dueno-a"));
  const id = await registrar(a, "Privada", "Pez");

  const contextoB = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const b = await contextoB.newPage();
  const correoB = correoDePrueba("ajeno-b");
  await crearCuentaConfirmada(b, correoB);

  for (const ruta of [`/mis-mascotas/${id}`, `/mis-mascotas/${id}/editar`]) {
    await b.goto(ruta);
    await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
    await expect(b.getByText("Privada")).toHaveCount(0);
  }
  // Un identificador inventado o mal escrito se ve igual.
  await b.goto("/mis-mascotas/no-es-un-id");
  await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
  await sinViolaciones(b);

  // Guardado forzado con la sesión de B directamente contra la API: no cambia nada.
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error: loginError } = await supabase.auth.signInWithPassword({ email: correoB, password: CONTRASENA });
  expect(loginError).toBeNull();
  const { data, error } = await supabase.from("animals").update({ name: "Robada" }).eq("id", id).select("id");
  expect(error).toBeNull();
  expect(data).toEqual([]);

  await a.goto(`/mis-mascotas/${id}`);
  await expect(a.getByRole("heading", { level: 1, name: "Privada" })).toBeVisible();

  await contextoA.close();
  await contextoB.close();
});

test("sin sesión, el perfil manda a entrar y luego regresa", async ({ page }) => {
  await page.goto("/mis-mascotas/00000000-0000-4000-8000-000000000000");
  await expect(page).toHaveURL(/\/entrar\?siguiente=%2Fmis-mascotas%2F00000000-0000-4000-8000-000000000000$/);
});
