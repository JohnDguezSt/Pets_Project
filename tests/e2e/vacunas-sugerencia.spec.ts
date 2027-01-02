import { expect, test, type Page } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { fechaEnFrase, parte, proximaFecha, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Próxima fecha sugerida según la vacuna, contra Supabase LOCAL. Crean cuentas
 * con correo, así que corren solo en escritorio. Las cuentas de cada caso van
 * en vacunas-reglas.spec.ts.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

const ZONA = "America/Mazatlan";
test.use({ timezoneId: ZONA });

/** El 1 de este mes, y el mismo día otro año: «1 dic 2027». */
const [ANIO, MES] = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date()).split("-") as [string, string];
const APLICADA = `${ANIO}-${MES}-01`;
const enAnios = (anios: number) => `${Number(ANIO) + anios}-${MES}-01`;
const texto = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(/\./g, "");

const nombre = (page: Page) => page.getByRole("combobox", { name: "Vacuna" });
const escribir = async (page: Page, vacuna: string) => {
  await parte(page, "¿Cuál le pusieron?");
  await nombre(page).fill(vacuna);
};
const usar = (page: Page) => page.getByRole("button", { name: "Usar esta fecha" });

async function mascota(page: Page, prefijo: string, especie: string, name = "Nala") {
  await crearCuentaConfirmada(page, correoDePrueba(prefijo));
  return registrarMascota(page, { nombre: name, especie });
}

test("se acepta la fecha sugerida y se marca así en el perfil, el registro y la Agenda", async ({ page }) => {
  const id = await mascota(page, "vacuna-sugerida", "Perro");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/mis-mascotas/${id}/registrar/vacuna`);
  await expect(page.getByRole("button", { name: "Anotar la próxima fecha" })).toBeVisible();

  await escribir(page, "rab");
  await expect(page.getByRole("option", { name: "Rabia Suele ir cada año" })).toBeVisible();
  await page.getByRole("option", { name: "Rabia" }).click();
  await expect(page.getByText("Dinos cuándo se la pusieron")).toBeVisible();
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", APLICADA);
  await expect(page.getByText(texto(enAnios(1)))).toBeVisible();
  await expect(usar(page)).toBeInViewport();
  await expect(page.getByRole("link", { name: /Norma oficial mexicana/ })).toHaveAttribute("href", /dof\.gob\.mx/);
  await sinViolaciones(page);

  // Nada se elige solo: hay que aceptarla, y se puede quitar.
  await expect(page.locator('input[name="next_due"]')).toHaveValue("");
  await usar(page).click();
  await expect(page.locator(":focus")).toContainText("la suya manda");
  await expect(page.locator('input[name="next_due"]')).toHaveValue(enAnios(1));
  await expect(page.getByText("la suya manda")).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Quitar fecha" }).click();
  await expect(page.locator('input[name="next_due"]')).toHaveValue("");
  await usar(page).click();
  await page.getByRole("button", { name: "Guardar vacuna" }).click();

  await expect(page.locator("[data-toast]")).toHaveText("Vacuna guardada.");
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText(/Rabia.*Fecha sugerida/);
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByText(`Próxima: ${texto(enAnios(1))} (sugerida)`)).toBeVisible();
});

test("la fecha del veterinario manda, y al corregir deja de ser sugerencia", async ({ page }) => {
  const id = await mascota(page, "vacuna-manual", "Perro");
  await page.goto(`/mis-mascotas/${id}/registrar/vacuna`);
  await escribir(page, "Rabia");
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", APLICADA);
  await usar(page).click();
  await page.getByRole("button", { name: "Guardar vacuna" }).click();
  const sigue = page.getByRole("region", { name: "Lo que sigue" });
  await sigue.getByRole("button", { name: /^Vacuna/ }).click();
  const enlace = page.getByRole("link", { name: "Ver el registro" });
  const registro = (await enlace.getAttribute("href"))!;
  await enlace.click();

  // Al abrir la corrección se conserva; al poner otra, queda la de la persona.
  const ventana = page.getByRole("dialog", { name: /Rabia/ });
  await ventana.getByRole("button", { name: "Corregir" }).click();
  await expect(ventana.getByText("la suya manda")).toBeVisible();
  const otra = `${Number(ANIO) + 1}-${MES}-15`;
  await proximaFecha(page, otra);
  await expect(ventana.getByText(`Nuestra sugerencia era el ${texto(enAnios(1))}.`)).toBeVisible();
  await sinViolaciones(page);
  await ventana.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(ventana.getByText("Le toca otra vez")).toBeVisible();
  await expect(ventana.getByText(texto(otra), { exact: true })).toBeVisible();
  await expect(ventana.getByText("(sugerida)")).toHaveCount(0);
  // La versión anterior conserva que era una sugerencia.
  await page.goto(registro);
  await expect(page.getByText(/\(sugerida\)/)).toHaveCount(1);
  await page.goto(`/mis-mascotas/${id}`);
  await expect(sigue).toContainText("Rabia");
  await expect(sigue).not.toContainText("Fecha sugerida");
});

test("si no se sabe si es la primera, pregunta; la frecuencia se puede cambiar", async ({ page }) => {
  const id = await mascota(page, "vacuna-pregunta", "Gato", "Michi");
  await page.goto(`/mis-mascotas/${id}/registrar/vacuna`);
  await escribir(page, "Triple felina");
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", APLICADA);
  await expect(page.getByText("¿Es la primera de Michi?")).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "No, es refuerzo" }).click();
  await expect(page.getByText(texto(enAnios(3)))).toBeVisible();
  await page.getByRole("radio", { name: "Cada año" }).check();
  await expect(page.getByText(texto(enAnios(1)))).toBeVisible();
  await expect(page.getByRole("radio", { name: "Cada año" })).toBeChecked();
  await sinViolaciones(page);

  // Al cambiar la vacuna, lo aceptado ya no corresponde.
  await usar(page).click();
  await escribir(page, "Giardia");
  await expect(page.locator('input[name="next_due"]')).toHaveValue("");
  await expect(page.getByText("Esta la decide tu veterinario")).toBeVisible();

  // Solo el año no alcanza; el mes, sí, aproximado.
  await escribir(page, "Rabia");
  await parte(page, "¿Cuándo se la pusieron?");
  await page.getByRole("button", { name: "¿No sabes el día? Usa solo mes o año" }).click();
  await page.getByRole("textbox", { name: "Año" }).fill("2020");
  await expect(page.getByText("Falta el mes")).toBeVisible();
  await page.getByRole("combobox", { name: /^Mes/ }).click();
  await page.getByRole("option", { name: "Agosto" }).click();
  await expect(page.getByText("Su refuerzo tocaba en agosto de 2021")).toBeVisible();
  await expect(usar(page)).toHaveCount(0);

  // El refuerzo ya pasó: guarda la vacuna y sigue con la cita, con el motivo puesto.
  await page.getByRole("button", { name: "Guardar y agendar cita" }).click();
  await expect(page).toHaveURL(/registrar\/cita\?motivo=vacunas/);
  await expect(page.getByRole("radio", { name: "Vacunas" })).toBeChecked();
  await expect(page.locator('input[name="detail"]')).toHaveValue("Refuerzo de Rabia");
  await page.goto(page.url().replace(/registrar\/.*/, "cartilla"));
  await expect(page.getByText("Rabia").first()).toBeVisible();
});

test("en la Agenda avisa que falta confirmarla", async ({ page }) => {
  const id = await mascota(page, "vacuna-agenda", "Perro");
  // Hace un año menos unos días: el refuerzo cae esta semana.
  const dia = (delta: number, anios = 0) => {
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
    const [y = 0, m = 1, d = 1] = hoy.split("-").map(Number);
    return new Date(Date.UTC(y + anios, m - 1, d + delta)).toISOString().slice(0, 10);
  };
  await page.goto(`/mis-mascotas/${id}/registrar/vacuna`);
  await escribir(page, "Rabia");
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", dia(3, -1));
  await usar(page).click();
  await page.getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(page.locator("[data-toast]")).toHaveText("Vacuna guardada.");
  await page.goto("/agenda");
  await page.getByRole("button", { name: /Rabia/ }).first().click();
  await expect(page.getByText("Fecha sugerida. Confírmala con tu veterinario.")).toBeVisible();
  await sinViolaciones(page);
});

test("se marca qué incluye la múltiple, al registrar y al corregir, y deja de sugerirse aparte", async ({ page }) => {
  const id = await mascota(page, "vacuna-incluye", "Perro");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/mis-mascotas/${id}/registrar/vacuna`);
  const incluye = page.getByRole("group", { name: "¿Qué incluye?" });
  const opcion = (name: string) => incluye.getByRole("checkbox", { name });
  await escribir(page, "Rabia");
  await expect(incluye).toHaveCount(0);
  await escribir(page, "Múltiple");
  await nombre(page).press("Tab");
  // Está a la vista, sin abrir nada.
  await expect(incluye).toBeVisible();
  await expect(opcion("No sé")).toBeChecked();
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", APLICADA);
  await page.getByRole("button", { name: "No, es refuerzo" }).click();
  await expect(page.getByText(texto(enAnios(1)))).toBeVisible();
  await sinViolaciones(page);
  await usar(page).click();
  await page.getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(page.locator("[data-toast]")).toHaveText("Vacuna guardada.");

  // Sin saberlo, se sigue sugiriendo, con el enlace para marcarlo.
  await page.goto(`/mis-mascotas/${id}/preguntar`);
  const lepto = page.getByRole("group", { name: "Leptospirosis", exact: true });
  await expect(lepto).toBeVisible();
  const ver = lepto.getByRole("button", { expanded: false });
  if (await ver.count()) await ver.click();
  await expect(lepto.getByText("¿Ya venía en «Múltiple»")).toBeVisible();
  await sinViolaciones(page);
  await lepto.getByRole("link", { name: "Marcar qué incluye: Múltiple" }).click();

  // Sin lo que va cada año se puede espaciar: ofrece la nueva fecha y conserva la aceptada.
  await parte(page, "¿Qué incluye?");
  await opcion("Moquillo").check({ force: true });
  await expect(opcion("No sé")).not.toBeChecked();
  await expect(page.locator('input[name="next_due"]')).toHaveValue(enAnios(1));
  await opcion("Leptospirosis").check({ force: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(page.getByText("Moquillo y leptospirosis")).toBeVisible();
  await expect(page.getByText(texto(enAnios(1)), { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/Fecha sugerida por la app/).filter({ visible: true })).toBeVisible();

  await page.goto(`/mis-mascotas/${id}/preguntar`);
  await expect(page.getByText("Leptospirosis, venía en «Múltiple»")).toBeVisible();
  await expect(lepto).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Rabia", exact: true }).getByRole("link", { name: /Marcar/ })).toHaveCount(0);

  // «No sé» quita lo marcado.
  await page.goBack();
  await page.getByRole("link", { name: "Corregir" }).click();
  await parte(page, "¿Qué incluye?");
  await expect(opcion("Leptospirosis")).toBeChecked();
  await opcion("No sé").check({ force: true });
  await expect(opcion("Leptospirosis")).not.toBeChecked();
});
