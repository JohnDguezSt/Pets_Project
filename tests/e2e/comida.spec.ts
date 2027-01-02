import { expect, type Page, test } from "@playwright/test";
import { angleOf, byMeal, isFoodAllergy, mealAngles, mealOf, timesOf } from "../../src/domain/feeding/feeding";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/** Alimentación (hito 7, maqueta aprobada el 28 dic 2026) contra Supabase local. */
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "escritorio", "Cambia de tamaño por su cuenta: basta un navegador.");
});
test.use({ timezoneId: "America/Mazatlan" });

const ventana = (page: Page) => page.getByRole("dialog", { name: "El plato de Thor" });
const aviso = (page: Page, texto: string) => page.locator("[data-toast]").filter({ hasText: texto });
const plato = (page: Page) => page.getByRole("region", { name: "Lo que come" });

test("las horas del día: cada una en su comida, en orden y sin encimarse", () => {
  expect(["04:00", "11:45", "12:00", "16:45", "17:00", "23:30", "03:45"].map(mealOf)).toEqual(["morning", "morning", "afternoon", "afternoon", "night", "night", "night"]);
  expect(timesOf("night").at(-1)).toBe("03:45");
  expect(["01:00", "19:00", "08:00"].sort(byMeal)).toEqual(["08:00", "19:00", "01:00"]);
  expect(angleOf("14:00")).toBe(90);
  for (const horas of [["11:45", "12:00", "17:00"], ["22:00", "23:00", "03:00"], ["04:00", "12:00", "17:00"]]) {
    const lugares = mealAngles(horas);
    lugares.forEach((lugar, n) => {
      expect(lugar).toBeGreaterThanOrEqual(14);
      expect(lugar).toBeLessThanOrEqual(166);
      if (n > 0) expect(lugares[n - 1]! - lugar).toBeGreaterThanOrEqual(35);
    });
  }
  expect(["Pollo", "Res", "Picadura de pulga", "Penicilina"].filter(isFoodAllergy)).toEqual(["Pollo", "Res"]);
});

test("armar su plato, marcar, corregir, cambiar de alimento, quitar y deshacer", async ({ page }, info) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("comida"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });

  // La primera vez: basta con «Listo».
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  await expect(plato(page).getByRole("heading", { name: "¿Qué come Thor?" })).toBeVisible();
  await sinViolaciones(page);
  await plato(page).getByRole("button", { name: "Armar su plato" }).click();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(aviso(page, "Su plato quedó guardado")).toBeVisible();
  await expect(plato(page).getByRole("heading", { name: "Croquetas" })).toBeVisible();

  // Marcar y desmarcar, con un toque; sigue al recargar.
  const guardando = new Set<unknown>();
  page.on("request", (request) => request.method() === "POST" && guardando.add(request));
  page.on("requestfinished", (request) => guardando.delete(request));
  page.on("requestfailed", (request) => guardando.delete(request));
  const manana = plato(page).getByRole("button", { name: "Comida de las 8:00" });
  const noche = plato(page).getByRole("button", { name: "Comida de las 19:00" });
  await manana.click();
  await expect(manana).toHaveAttribute("aria-pressed", "true");
  await noche.click();
  await expect(noche).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => guardando.size).toBe(0);
  await noche.click();
  await expect(noche).toHaveAttribute("aria-pressed", "false");
  // Se ve de inmediato, pero se recarga hasta que quedó guardado.
  await page.waitForTimeout(300);
  await expect.poll(() => guardando.size).toBe(0);
  await page.reload();
  await expect(manana).toHaveAttribute("aria-pressed", "true");
  await expect(noche).toHaveAttribute("aria-pressed", "false");

  // Corregir: el nombre, otra comida y los detalles; no deja nada en el historial.
  await plato(page).getByRole("button", { name: "Cambiar su plato" }).click();
  // Letra por letra: lo que aparece mientras se escribe no se come ninguna.
  await ventana(page).getByLabel("¿Cuál es?").fill("");
  await ventana(page).getByLabel("¿Cuál es?").pressSequentially("Croquetas con uvas", { delay: 20 });
  await expect(ventana(page).getByLabel("¿Cuál es?")).toHaveValue("Croquetas con uvas");
  await expect(ventana(page).getByText("Ojo: le hace daño a Thor")).toBeVisible();
  await ventana(page).getByLabel("¿Cuál es?").fill("Croquetas de cordero");
  await expect(ventana(page).getByText("Ojo: le hace daño a Thor")).toBeHidden();
  await ventana(page).getByText("No, solo lo corrijo").click();
  await ventana(page).getByRole("button", { name: /^Tarde/ }).click();
  await expect(ventana(page).getByRole("combobox", { name: "Hora de la tarde" })).toHaveText("14:00");
  await ventana(page).getByRole("button", { name: /Más detalles/ }).click();
  await ventana(page).getByLabel("Porción").fill("1 taza y media");
  await ventana(page).getByRole("switch", { name: "Lo indicó su veterinario" }).click();
  await ventana(page).getByLabel("¿Qué no debe comer?").fill("Uvas");
  await ventana(page).getByLabel("¿Qué no debe comer?").press("Enter");
  // Lo que se quedó escrito sin «Agregar» también cuenta.
  await ventana(page).getByLabel("¿Qué no debe comer?").fill("Chocolate");
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(plato(page).getByRole("heading", { name: "Croquetas de cordero" })).toBeVisible();
  await expect(plato(page).getByText("1 taza y media")).toBeVisible();
  await expect(plato(page).getByRole("list", { name: "Nada de" }).getByRole("listitem")).toHaveText(["Uvas", "Chocolate"]);
  await expect(plato(page).getByRole("list", { name: "Comidas de hoy" }).getByRole("listitem")).toHaveCount(3);
  await expect(manana).toHaveAttribute("aria-pressed", "true");

  // Cambiar de alimento: el anterior queda en su historial y lo marcado hoy sigue marcado.
  await plato(page).getByRole("button", { name: "Cambiar su plato" }).click();
  // Se suma lo húmedo y se quita la croqueta; siempre queda al menos uno.
  await ventana(page).getByRole("button", { name: /^Húmedo/ }).click();
  await ventana(page).getByRole("button", { name: /^Croquetas/ }).click();
  await ventana(page).getByRole("button", { name: /^Húmedo/ }).click();
  await expect(ventana(page).getByRole("button", { name: /^Húmedo/ })).toHaveAttribute("aria-pressed", "true");
  await ventana(page).getByLabel("¿Cuál es?").fill("Lata de salmón");
  await ventana(page).getByLabel("¿Por qué? (opcional)").fill("Le caía pesado");
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("cambio.png") });
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(plato(page).getByRole("heading", { name: "Lata de salmón" })).toBeVisible();
  await expect(manana).toHaveAttribute("aria-pressed", "true");
  await manana.click();
  await expect(manana).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("tab", { name: "Salud" }).click();
  await page.getByRole("button", { name: "Comida", exact: true }).click();
  await page.getByRole("button", { name: /Comía\s*Croquetas de cordero/ }).click();
  const antes = page.getByRole("dialog", { name: /Croquetas de cordero/ });
  await expect(antes).toContainText("Lo indicó su veterinario");
  await expect(antes).toContainText("Uvas y Chocolate");
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("historial.png") });
  await antes.getByRole("button", { name: "Quitar de su historial" }).click();
  await expect(page.getByRole("button", { name: /Comía/ })).toHaveCount(0);

  // Quitar lo que come ahora, y deshacer.
  await page.getByRole("tab", { name: "Día a día" }).click();
  await plato(page).getByRole("button", { name: "Cambiar su plato" }).click();
  await ventana(page).getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(plato(page).getByRole("heading", { name: "¿Qué come Thor?" })).toBeVisible();
  await aviso(page, "Se quitó su alimento").getByRole("button", { name: "Deshacer" }).click();
  await expect(plato(page).getByRole("heading", { name: "Lata de salmón" })).toBeVisible();

  for (const [nombre, tamano] of [
    ["angosto", { width: 360, height: 640 }],
    ["tableta", { width: 820, height: 1180 }],
    ["computadora", { width: 1440, height: 900 }],
  ] as const) {
    await page.setViewportSize(tamano);
    await page.goto(`/mis-mascotas/${id}?vista=dia`);
    await expect(plato(page).getByRole("heading", { name: "Lata de salmón" })).toBeVisible();
    await sinViolaciones(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`pestana-${nombre}.png`), fullPage: true });
  }
  // En computadora, «Lo que sigue» va junto a la foto, a la izquierda de su plato.
  const sigue = (await page.getByText("Lo que sigue", { exact: true }).filter({ visible: true }).first().boundingBox())!;
  expect(sigue.x + sigue.width).toBeLessThan((await plato(page).boundingBox())!.x);

  // La ficha para el veterinario lo lleva.
  await page.goto(`/mis-mascotas/${id}/ficha`);
  await expect(page.getByRole("img", { name: /Vista previa/ })).toContainText("Lata de salmón");
});

test("BARF y varios alimentos en el mismo plato", async ({ page }, info) => {
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("combinado"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  const tipo = (nombre: string) => ventana(page).getByRole("group", { name: "¿Qué come Thor?" }).getByRole("button", { name: new RegExp(`^${nombre}`) });

  // Croquetas con sobre, sin escribir nada.
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  await plato(page).getByRole("button", { name: "Armar su plato" }).click();
  await tipo("Húmedo").click();
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("combinado.png") });
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(plato(page).getByRole("heading", { name: "Croquetas con húmedo" })).toBeVisible();

  // Se conserva al volver a abrir; ahora, solo BARF.
  await plato(page).getByRole("button", { name: "Cambiar su plato" }).click();
  await expect(tipo("Croquetas")).toHaveAttribute("aria-pressed", "true");
  await expect(tipo("Húmedo")).toHaveAttribute("aria-pressed", "true");
  await tipo("BARF").click();
  await expect(ventana(page).getByText("Crudo con croquetas")).toBeVisible();
  await expect(ventana(page).getByRole("link", { name: /^Fuente: WSAVA/ })).toBeVisible();
  await tipo("Croquetas").click();
  await expect(ventana(page).getByText("Crudo con croquetas")).toBeHidden();
  await expect(ventana(page).getByText("su dieta esté balanceada")).toBeVisible();
  await ventana(page).getByLabel("¿Cuál es?").fill("Pollo sin cebolla, con chocolate");
  await expect(ventana(page).getByText("Ojo: le hace daño a Thor")).toBeVisible();
  await expect(ventana(page).getByText("Cebolla y ajo")).toBeHidden();
  await tipo("Húmedo").click();
  await ventana(page).getByLabel("¿Cuál es?").fill("BARF de pollo");
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(plato(page).getByRole("heading", { name: "BARF de pollo" })).toBeVisible();
  await page.reload();
  await plato(page).getByRole("button", { name: "Cambiar su plato" }).click();
  await expect(tipo("BARF")).toHaveAttribute("aria-pressed", "true");
  await expect(tipo("Croquetas")).toHaveAttribute("aria-pressed", "false");
});

test("Qué le hace daño depende de la especie", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("dano"));
  const perro = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  await page.goto(`/mis-mascotas/${perro}?vista=dia`);
  await plato(page).getByRole("button", { name: "Qué le hace daño" }).click();
  const lista = page.getByRole("dialog", { name: "Qué le hace daño a Thor" });
  await expect(lista.getByRole("region", { name: "Nunca" }).getByText("Uvas y pasas")).toBeVisible();
  await expect(lista.getByRole("region", { name: "Nunca" }).getByText("Huesos cocidos")).toBeVisible();
  await expect(lista.getByRole("region", { name: "Con cuidado" }).getByText("Patas deshidratadas")).toBeVisible();
  await expect(lista.getByText("Aguacate")).toHaveCount(0);
  await expect(lista.getByRole("link", { name: /^Fuente: Manual Veterinario Merck/ })).toBeVisible();
  await sinViolaciones(page);

  const conejo = await registrarMascota(page, { nombre: "Copo", especie: "Conejo" });
  await page.goto(`/mis-mascotas/${conejo}?vista=dia`);
  await plato(page).getByRole("button", { name: "Qué le hace daño" }).click();
  await expect(page.getByRole("region", { name: "Nunca" }).getByText("Aguacate")).toBeVisible();
});

test("Registrar abre su plato donde se esté; nadie más lo ve", async ({ page, browser }, info) => {
  await crearCuentaConfirmada(page, correoDePrueba("comida-registrar"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  const registrar = page.getByRole("dialog", { name: "¿Qué quieres registrar?" });

  // Desde Inicio llega a «Día a día» con la ventana abierta; al recargar ya no.
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("registrar.png") });
  await registrar.getByRole("link", { name: "Comida" }).click();
  await expect(ventana(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}\\?vista=dia$`));
  await ventana(page).getByRole("button", { name: /^Casera/ }).click();
  await ventana(page).getByLabel("¿Cuál es?").fill("Pollo con arroz");
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(plato(page).getByRole("heading", { name: "Pollo con arroz" })).toBeVisible();

  // Desde el perfil, sin cambiar de página; cerrar sin «Listo» no guarda.
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await registrar.getByRole("link", { name: "Comida" }).click();
  await expect(ventana(page).getByLabel("¿Cuál es?")).toHaveValue("Pollo con arroz");
  await ventana(page).getByLabel("¿Cuál es?").fill("Otra cosa");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Salir sin guardar" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}$`));
  await page.getByRole("tab", { name: "Día a día" }).click();
  await expect(plato(page).getByRole("heading", { name: "Pollo con arroz" })).toBeVisible();

  const otra = await browser.newPage();
  await crearCuentaConfirmada(otra, correoDePrueba("comida-ajena"));
  await otra.goto(`/mis-mascotas/${id}?vista=dia`);
  await expect(otra.getByText("Pollo con arroz")).toHaveCount(0);
  await otra.close();
});
