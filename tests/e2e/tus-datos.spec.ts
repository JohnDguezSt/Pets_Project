import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { crc32 } from "../../src/features/account/copy/zip";
import { correoDePrueba } from "./helpers/correo";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, subirFoto, sinViolaciones } from "./helpers/mascotas";

/*
 * «Tus datos» contra Supabase LOCAL: descargar una copia y eliminar la cuenta.
 * Crean cuentas con correo, así que corren solo en el proyecto de escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
  // Registran una mascota con todo antes de empezar.
  test.slow();
});
test.use({ timezoneId: "America/Mazatlan" });

const boton = (page: Page, nombre: string) => page.getByRole("button", { name: nombre, exact: true }).filter({ visible: true });
const campo = (page: Page, etiqueta: string) => page.getByLabel(etiqueta, { exact: true }).filter({ visible: true });

/** Lee un ZIP sin comprimir y comprueba la suma de cada archivo. */
function abrirZip(bytes: Buffer): Map<string, Buffer> {
  const archivos = new Map<string, Buffer>();
  let en = 0;
  while (bytes.readUInt32LE(en) === 0x04034b50) {
    const largo = bytes.readUInt32LE(en + 18);
    const nombre = bytes.readUInt16LE(en + 26);
    const inicio = en + 30 + nombre + bytes.readUInt16LE(en + 28);
    const datos = bytes.subarray(inicio, inicio + largo);
    expect(crc32(datos)).toBe(bytes.readUInt32LE(en + 14));
    archivos.set(bytes.subarray(en + 30, en + 30 + nombre).toString("utf8"), datos);
    en = inicio + largo;
  }
  expect(bytes.readUInt16LE(bytes.length - 12)).toBe(archivos.size);
  return archivos;
}

/** Una mascota con foto, documento, nota y vacuna. */
async function conDatos(page: Page) {
  const imagen = (background: string) => sharp({ create: { width: 900, height: 900, channels: 3, background } }).jpeg().toBuffer();
  const id = await registrarMascota(page, {
    nombre: "Ñandú & Cía",
    especie: "Gato",
    identidad: async (p) => {
      await p.getByLabel(/microchip/i).filter({ visible: true }).fill("985112003456789");
    },
  });
  await subirFoto(page, id, await imagen("#c98a3a"));

  await page.goto(`/mis-mascotas/${id}/registrar/nota`);
  await page.getByLabel("¿Qué pasó?").fill('=1+1 <b>"comió" & durmió</b>\nmuy bien');
  await boton(page, "Guardar nota").click();
  await expect(page.locator("[data-toast]")).toHaveText("Nota guardada.");

  await page.goto(`/mis-mascotas/${id}?vista=documentos`);
  await boton(page, "Agregar documento").click();
  const selector = page.waitForEvent("filechooser");
  // Teléfono: «Elegir fotos»; escritorio: la zona de la ventana.
  await page.getByRole("button", { name: /Elegir fotos/ }).click();
  await (await selector).setFiles([{ name: "1.jpg", mimeType: "image/jpeg", buffer: await imagen("#36aaa3") }]);
  await expect(page.getByRole("button", { name: "¿Qué es?: su cartilla" })).toBeVisible();
  await boton(page, "Guardar documento").click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Documento guardado." })).toBeVisible();
  return id;
}

async function conTratamientoYPeso(page: Page, id: string) {
  await page.goto(`/mis-mascotas/${id}/registrar/peso`);
  await campo(page, "Peso").fill("4.2");
  await boton(page, "Guardar peso").click();
  await expect(page.locator("[data-toast]")).toHaveText("Peso guardado.");
  await page.goto(`/mis-mascotas/${id}/registrar/tratamiento`);
  await campo(page, "¿Cómo se llama?").fill("Amoxicilina");
  await campo(page, "Cantidad por toma").fill("1");
  await boton(page, "Activar tratamiento").click();
  await expect(page.getByText("Tratamiento activado.")).toBeVisible();
  await page.goto("/veterinarios");
  await page.getByRole("button", { name: "Agregar veterinario" }).filter({ visible: true }).first().click();
  await campo(page, "Nombre").fill("Dra. Elena Prueba");
  await page.getByRole("checkbox", { name: "Ñandú & Cía" }).check();
  await boton(page, "Guardar").click();
  await expect(page.getByText("Veterinario guardado")).toBeVisible();
}

async function descargarCopia(page: Page, ruta: string) {
  await boton(page, "Preparar copia").click();
  await expect(boton(page, "Guardar archivo")).toBeFocused();
  await expect(page.getByText(/Tu copia está lista/)).toBeVisible();
  const descarga = page.waitForEvent("download");
  await boton(page, "Guardar archivo").click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/^copia-tupet-\d{4}-\d{2}-\d{2}\.zip$/);
  await archivo.saveAs(ruta);
  return abrirZip(readFileSync(ruta));
}

test("descargar una copia: hoja de cálculo, fotos y documentos; se puede elegir", async ({ page, browser }, testInfo) => {
  await crearCuentaConfirmada(page, correoDePrueba("copia"));
  const id = await conDatos(page);
  await conTratamientoYPeso(page, id);
  await page.goto(`/mis-mascotas/${id}/registrar/desparasitar`);
  await page.getByRole("checkbox", { name: "Lombrices" }).check();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator("[data-toast]")).toContainText("Guardado.");
  await page.goto("/cuenta");
  await page.getByRole("navigation", { name: "Secciones de tu cuenta" }).getByRole("link", { name: /Tus datos/ }).click();
  await expect(page).toHaveURL(/\/cuenta\/datos$/);
  await expect(page.getByRole("switch", { name: "Incluir fotos" })).toHaveAccessibleDescription(/^unos /);
  await expect(page.getByRole("switch", { name: "Incluir documentos" })).toHaveAccessibleDescription(/^unos /);
  await sinViolaciones(page);

  const todo = await descargarCopia(page, testInfo.outputPath("copia.zip"));
  await sinViolaciones(page);
  const nombres = [...todo.keys()];
  expect(nombres).toHaveLength(3);
  expect(nombres[0]).toBe("mis-datos.xlsx");
  expect(nombres[1]).toMatch(/^fotos\/nandu-cia\/\d{4}-\d{2}-\d{2}\.webp$/);
  expect((await sharp(todo.get(nombres[1]!)).metadata()).format).toBe("webp");
  expect(nombres[2]).toBe("documentos/nandu-cia/cartilla-de-vacunacion.pdf");
  expect(todo.get(nombres[2]!)!.subarray(0, 5).toString()).toBe("%PDF-");

  const libro = abrirZip(todo.get("mis-datos.xlsx")!);
  const mascotas = libro.get("xl/worksheets/sheet2.xml")!.toString();
  expect(mascotas).toContain("Ñandú &amp; Cía");
  // Como texto: Excel no lo redondea.
  expect(mascotas).toMatch(/t="inlineStr"><is><t xml:space="preserve">985112003456789</);
  expect(libro.get("xl/worksheets/sheet12.xml")!.toString()).toContain("=1+1 &lt;b&gt;&quot;comió&quot; &amp; durmió&lt;/b&gt;\nmuy bien");

  expect(libro.get("xl/worksheets/sheet5.xml")!.toString()).toMatch(/>Pastilla<.*>Lombrices</);
  expect(libro.get("xl/worksheets/sheet6.xml")!.toString()).toMatch(/Dra\. Elena Prueba<.*Ñandú &amp; Cía</);
  expect(libro.get("xl/worksheets/sheet9.xml")!.toString()).toContain("1 tableta 2 veces al día, a las 8:00 y 20:00");
  expect(libro.get("xl/worksheets/sheet10.xml")!.toString().match(/>Pendiente</g)).toHaveLength(14);
  expect(libro.get("xl/worksheets/sheet11.xml")!.toString()).toContain("<v>4.2</v>");

  // Al cambiar lo elegido, la copia lista ya no vale.
  await page.getByRole("switch", { name: "Incluir fotos" }).click();
  await page.getByRole("switch", { name: "Incluir documentos" }).click();
  expect([...(await descargarCopia(page, testInfo.outputPath("solo-datos.zip"))).keys()]).toEqual(["mis-datos.xlsx"]);

  // Si una foto no baja, se dice: la copia no se da por completa.
  await page.route("**/fotos/**/original.webp", (ruta) => ruta.abort());
  await page.getByRole("switch", { name: "Incluir fotos" }).click();
  await boton(page, "Preparar copia").click();
  await expect(page.getByText(/Falta 1 archivo/)).toBeVisible();
  await expect(boton(page, "Preparar otra vez")).toBeVisible();
  await sinViolaciones(page);

  // Los datos son de quien tiene la sesión.
  const anonimo = await browser.newContext({ baseURL: "http://localhost:3100" });
  const ajena = await anonimo.request.get("/cuenta/datos/copia", { maxRedirects: 0 });
  expect(ajena.status()).toBe(307);
  await crearCuentaConfirmada(await anonimo.newPage(), correoDePrueba("copia-ajena"));
  const otra = await anonimo.request.get("/cuenta/datos/copia");
  expect(otra.headers()["cache-control"]).toContain("no-store");
  expect(await otra.text()).not.toContain("Ñandú");
  await anonimo.close();
});

test("eliminar la cuenta: pide contraseña y la palabra, y no queda nada", async ({ page }) => {
  const correo = correoDePrueba("eliminar");
  await crearCuentaConfirmada(page, correo);
  const id = await conDatos(page);
  const foto = (await page.goto(`/mis-mascotas/${id}`), await page.locator('main img[src^="/fotos/"]').filter({ visible: true }).first().getAttribute("src"))!;

  await page.goto("/cuenta/datos");
  await boton(page, "Eliminar mi cuenta").click();
  await expect(page.getByRole("dialog", { name: "¿Eliminar tu cuenta?" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "1 foto y 1 documento" })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("listitem").filter({ hasText: /^1 mascota$/ })).toBeVisible();
  await sinViolaciones(page);

  const eliminar = boton(page, "Eliminar cuenta");
  await expect(eliminar).toHaveAttribute("aria-disabled", "true");
  // Tocarlo antes de tiempo dice qué falta.
  await campo(page, "Tu contraseña").fill("no es esta contraseña");
  await eliminar.click({ force: true });
  await expect(campo(page, "Escribe ELIMINAR para confirmar")).toHaveAccessibleDescription(/Escribe la palabra ELIMINAR/);

  await campo(page, "Tu contraseña").fill("no es esta contraseña");
  await campo(page, "Escribe ELIMINAR para confirmar").fill("eliminar");
  await expect(eliminar).not.toHaveAttribute("aria-disabled");
  await eliminar.click();
  await expect(campo(page, "Tu contraseña")).toHaveAccessibleDescription(/no es tu contraseña/);
  await expect(campo(page, "Tu contraseña")).toBeFocused();
  await sinViolaciones(page);

  await campo(page, "Tu contraseña").fill(CONTRASENA);
  await campo(page, "Escribe ELIMINAR para confirmar").fill("ELIMINAR");
  const olvidar = page.waitForResponse(/cuenta-eliminada\/limpiar/);
  await eliminar.click();
  await expect(page).toHaveURL(/\/cuenta-eliminada$/);
  await expect(page.getByRole("heading", { level: 1, name: "Tu cuenta se eliminó" })).toBeVisible();
  await olvidar;
  // El navegador tampoco se queda con la foto que tenía guardada.
  await expect
    .poll(() => page.evaluate(async (src) => (await fetch(src, { cache: "force-cache" })).status, foto))
    .toBe(404);
  await sinViolaciones(page);

  // Sin sesión, sin foto y sin cuenta: la misma contraseña ya no entra.
  expect((await page.context().cookies()).filter((cookie) => cookie.name.startsWith("sb-") && cookie.value)).toEqual([]);
  expect((await page.request.get(foto)).status()).toBe(404);
  await page.getByRole("link", { name: "Ir a la página de inicio" }).click();
  await expect(page.getByRole("link", { name: "Ya tengo cuenta" })).toBeVisible();
  await page.goto("/entrar");
  await campo(page, "Correo electrónico").fill(correo);
  await campo(page, "Contraseña").fill(CONTRASENA);
  await boton(page, "Entrar").click();
  await expect(page.getByText("El correo o la contraseña no coinciden.")).toBeVisible();
});
