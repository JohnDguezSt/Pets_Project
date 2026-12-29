import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones, TELEFONO, usarFoto } from "./helpers/mascotas";

/**
 * Diario (hito 7, maqueta aprobada el 28 dic 2026) contra Supabase local: un
 * toque guarda, los detalles son opcionales y nada se pierde al cerrar.
 */
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "escritorio", "Cambia de tamaño por su cuenta: basta un navegador.");
});
test.use({ timezoneId: "America/Mazatlan" });

const ventana = (page: Page) => page.getByRole("dialog", { name: /¿Cómo est(á|aba) Thor\?/ });
const aviso = (page: Page, texto: string) => page.locator("[data-toast]").filter({ hasText: texto });
const carita = (page: Page, nombre: string) => page.getByRole("tabpanel").getByRole("button", { name: nombre });

test("un toque guarda; detalles, foto, corregir, quitar y deshacer", async ({ page }, info) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("diario"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });

  // Una nota de antes, de cuando no había diario.
  await page.goto(`/mis-mascotas/${id}/registrar/nota`);
  await page.getByLabel("¿Qué pasó?").fill("Estrenó cama");
  await page.getByRole("button", { name: "Guardar nota" }).click();
  await expect(aviso(page, "Nota guardada.")).toBeVisible();

  await page.getByRole("tab", { name: "Día a día" }).click();
  await expect(page).toHaveURL(/vista=dia/);
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("pestana-vacia.png"), fullPage: true });

  // Un toque: se abre con la carita puesta y, aunque se cierre sin más, ya quedó.
  await carita(page, "Decaído").click();
  await expect(ventana(page).getByRole("button", { name: "Decaído" })).toHaveAttribute("aria-pressed", "true");
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("ventana.png") });
  await page.keyboard.press("Escape");
  await expect(ventana(page)).toBeHidden();
  await expect(aviso(page, "Guardado en su diario")).toBeVisible();
  await expect(carita(page, "Decaído")).toHaveAttribute("aria-pressed", "true");

  // Tocar la misma abre lo de hoy: se agregan detalles y foto, sin duplicarlo.
  await carita(page, "Decaído").click();
  await ventana(page).getByRole("button", { name: "Comió menos" }).click();
  await ventana(page).getByRole("button", { name: "Escribir" }).click();
  await ventana(page).getByLabel("¿Qué pasó?").fill("Dejó medio plato");
  const buffer = await sharp({ create: { width: 700, height: 700, channels: 3, background: "#7aa28f" } }).jpeg().toBuffer();
  await ventana(page).getByTestId("form-photo").setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer });
  await usarFoto(page);
  await expect(ventana(page).getByRole("img", { name: /^Foto de su diario/ })).toBeVisible();
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("ventana-llena.png") });
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(ventana(page)).toBeHidden();

  // Su foto no entra a la galería.
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  await expect(page.getByRole("tab", { name: "Fotos" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: /^Ver foto/ })).toHaveCount(0);

  // El camino: lo de hoy y la nota de antes.
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  await page.getByRole("link", { name: "Su diario" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Diario" })).toBeVisible();
  const hoy = page.getByRole("button", { name: /^Editar: Hoy.*Decaído\s*Comió menos\. Dejó medio plato/ });
  await expect(hoy).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Estrenó cama/ })).toBeVisible();
  await sinViolaciones(page);

  // Otra entrada, escrita antes de que respondiera la primera: todo queda en una sola.
  await page.getByRole("button", { name: "Anotar cómo está" }).click();
  await expect(ventana(page).getByText("Con un toque queda guardado")).toBeVisible();
  await ventana(page).getByRole("button", { name: "Como siempre" }).click();
  await ventana(page).getByRole("button", { name: "Muy activo" }).click();
  await ventana(page).getByRole("button", { name: "Escribir" }).click();
  await ventana(page).getByLabel("¿Qué pasó?").fill("Corrió en el parque");
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  const activo = page.getByRole("button", { name: /^Editar: Hoy.*Muy activo\s*Corrió en el parque/ });
  await expect(activo).toBeVisible();
  await expect(page.getByRole("button", { name: /^Editar:/ })).toHaveCount(2);
  await page.screenshot({ path: info.outputPath("camino-celular.png"), fullPage: true });

  // Quitar y deshacer.
  await activo.click();
  await ventana(page).getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(activo).toBeHidden();
  await aviso(page, "Se quitó de su diario").getByRole("button", { name: "Deshacer" }).click();
  await expect(activo).toBeVisible();

  // Tableta y computadora.
  for (const [nombre, tamano] of [
    ["tableta", { width: 820, height: 1180 }],
    ["computadora", { width: 1440, height: 900 }],
    ["bajo", { width: 411, height: 711 }],
  ] as const) {
    await page.setViewportSize(tamano);
    await page.goto(`/mis-mascotas/${id}/diario`);
    await expect(hoy).toBeVisible();
    await sinViolaciones(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`camino-${nombre}.png`), fullPage: true });
    await hoy.click();
    await expect(ventana(page).getByRole("img", { name: /^Foto de su diario/ })).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: info.outputPath(`ventana-${nombre}.png`) });
    await page.goto(`/mis-mascotas/${id}?vista=dia`);
    await expect(carita(page, "Muy activo")).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: info.outputPath(`pestana-${nombre}.png`), fullPage: true });
  }

  // Ficha para el veterinario: solo si se elige, con su periodo.
  await page.goto(`/mis-mascotas/${id}/ficha`);
  const hoja = page.getByRole("img", { name: /Vista previa/ });
  await expect(hoja).toContainText("Vacunas");
  await expect(hoja).not.toContainText("Dejó medio plato");
  await page.getByRole("switch", { name: "Su diario" }).click();
  await expect(hoja).toContainText("Diario, últimos 7 días");
  await expect(hoja).toContainText("Comió menos. Dejó medio plato");
  await page.getByRole("button", { name: "30 días" }).click();
  await expect(hoja).toContainText("Diario, últimos 30 días");
  await sinViolaciones(page);
});

test("Registrar abre el diario donde se esté; nadie más lo ve", async ({ page, browser }) => {
  await crearCuentaConfirmada(page, correoDePrueba("diario-registrar"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });

  // Desde Inicio llega a su diario con la ventana abierta; al recargar ya no.
  await page.goto("/");
  await page.getByRole("region", { name: "Registro rápido" }).getByRole("link", { name: "Diario" }).click();
  await expect(ventana(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}/diario$`));
  await ventana(page).getByRole("button", { name: "Algo le pasa" }).click();
  await ventana(page).getByRole("button", { name: "Se rasca" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(page.getByRole("button", { name: /^Editar: Hoy.*Se rasca/ })).toBeVisible();

  // Desde el perfil, sin cambiar de página.
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await page.getByRole("dialog", { name: "¿Qué quieres registrar?" }).getByRole("link", { name: "Diario" }).click();
  await expect(ventana(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}$`));
  await page.keyboard.press("Escape");
  // Sin tocar nada, no se guarda nada.
  await expect(aviso(page, "Guardado en su diario")).toHaveCount(0);

  const otra = await browser.newPage();
  await crearCuentaConfirmada(otra, correoDePrueba("diario-ajena"));
  await otra.goto(`/mis-mascotas/${id}/diario`);
  await expect(otra.getByText("Se rasca")).toHaveCount(0);
  await expect(otra.getByRole("heading", { level: 1, name: "Diario" })).toHaveCount(0);
  await otra.close();
});
