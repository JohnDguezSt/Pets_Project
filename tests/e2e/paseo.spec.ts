import { expect, type Page, test } from "@playwright/test";
import { clockText, minutesOf, pause, resume, walkedSeconds } from "../../src/domain/walks/walks";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/** El cronómetro del paseo (hito 7, maqueta aprobada el 28 dic 2026) contra Supabase local. */
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "escritorio", "Cambia de tamaño por su cuenta: basta un navegador.");
});
test.use({ timezoneId: "America/Mazatlan" });

const ventana = (page: Page) => page.getByRole("dialog");
const paseo = (page: Page) => page.getByRole("region", { name: "Sus rutinas" }).getByRole("button", { name: /^Paseo,/ });
const tarjeta = (page: Page) => page.getByRole("button", { name: /^Volver al paseo/ });

async function conPaseo(page: Page, cuenta: string) {
  await crearCuentaConfirmada(page, correoDePrueba(cuenta));
  await registrarMascota(page, { nombre: "Michi", especie: "Gato" });
  await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  await page.getByRole("region", { name: "¿Le sumas una rutina?" }).getByRole("button", { name: "Paseo" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(paseo(page)).toHaveAccessibleName("Paseo, hoy");
  return id;
}

/** Como si llevaran ese tiempo caminando: el cronómetro solo guarda cuándo empezó. */
const adelantar = (page: Page, segundos: number) =>
  page.evaluate((ms) => {
    const key = Object.keys(localStorage).find((one) => one.startsWith("paseo:"))!;
    const walk = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...walk, startedAt: walk.startedAt - ms, since: walk.since - ms }));
  }, segundos * 1000);

test("el tiempo sale de cuándo empezó, sin contar las pausas", () => {
  const empieza = { before: 0, since: 1_000 };
  expect(walkedSeconds(empieza, 61_000)).toBe(60);
  const pausa = pause(empieza, 61_000);
  expect(walkedSeconds(pausa, 9_999_000)).toBe(60);
  expect(walkedSeconds(resume(pausa, 100_000), 130_000)).toBe(90);
  // Entre un segundo y un día, que es lo que se puede guardar.
  expect(walkedSeconds(empieza, 1_000)).toBe(1);
  expect(walkedSeconds(empieza, 1e12)).toBe(86_400);
  expect([5, 1458, 5058].map(clockText)).toEqual(["0:05", "24:18", "1:24:18"]);
  expect([10, 1458, 1475].map(minutesOf)).toEqual([1, 24, 25]);
});

test("empezar, minimizar, volver a abrir la app, pausar y terminar", async ({ page }) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await conPaseo(page, "paseo");
  await paseo(page).click();
  const quienes = ventana(page).getByRole("group", { name: "¿Quién sale a pasear?" });
  await expect(quienes.getByRole("button", { name: "Thor" })).toHaveAttribute("aria-pressed", "true");
  await expect(quienes.getByRole("button", { name: "Michi" })).toHaveCount(0);
  // Siempre queda alguien.
  await quienes.getByRole("button", { name: "Thor" }).click();
  await expect(quienes.getByRole("button", { name: "Thor" })).toHaveAttribute("aria-pressed", "true");
  await quienes.getByRole("button", { name: "Nala" }).click();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Comenzar" }).click();
  await expect(ventana(page).getByRole("heading", { name: /^De paseo con (Nala y Thor|Thor y Nala)$/ })).toBeVisible();
  await expect(ventana(page).getByRole("timer")).toHaveText("0:02");
  await expect(ventana(page).locator("[data-leaf]")).toHaveCount(2);
  await expect(ventana(page).locator("[data-leaf]").first()).toHaveAttribute("data-leaf", "00");
  await sinViolaciones(page);

  // Minimizado, sigue corriendo en las demás pantallas y al volver a abrir la app.
  await ventana(page).getByRole("button", { name: "Minimizar" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(tarjeta(page)).toBeVisible();
  await adelantar(page, 1450);
  await page.goto("/");
  await expect(tarjeta(page)).toContainText(/24:\d\d/);
  await sinViolaciones(page);
  await page.getByRole("navigation").getByRole("link", { name: "Agenda" }).click();
  await expect(page).toHaveURL(/agenda/);
  await expect(tarjeta(page)).toHaveCount(1);
  await expect(tarjeta(page)).toContainText(/24:\d\d/);

  await page.getByRole("button", { name: "Pausa", exact: true }).click();
  await expect(tarjeta(page)).toContainText("En pausa");
  const detenido = await tarjeta(page).getByRole("timer").textContent();
  await page.waitForTimeout(1500);
  await expect(tarjeta(page).getByRole("timer")).toHaveText(detenido!);
  await tarjeta(page).click();
  await expect(ventana(page).getByText("Descansen lo que quieran")).toBeVisible();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Seguir" }).click();
  await ventana(page).getByRole("button", { name: "Terminar" }).click();
  await expect(ventana(page).getByRole("heading", { name: "¡Qué buen paseo!" })).toBeVisible();
  await expect(ventana(page).getByRole("textbox", { name: "minutos" })).toHaveValue("24");
  await sinViolaciones(page);

  // Corregir: de 24 sube a 25, el siguiente múltiplo de cinco.
  await ventana(page).getByRole("button", { name: "Corregir el tiempo" }).click();
  await ventana(page).getByRole("button", { name: "Más tiempo" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(tarjeta(page)).toBeHidden();
  await page.waitForLoadState("networkidle");

  // Quedó en su día y la rutina, hecha. También en el de Nala, que fue con él.
  await page.goto("/mis-mascotas");
  await page.getByRole("link", { name: /Thor/ }).first().click();
  await page.getByRole("tab", { name: "Día a día" }).or(page.getByRole("link", { name: "Día a día" })).first().click();
  await expect(paseo(page)).toHaveAccessibleName("Paseo, hecho · 25 min");

  // Verlo y quitarlo deja la rutina pendiente; deshacer lo devuelve.
  await paseo(page).click();
  await ventana(page).getByRole("button", { name: /· 25 min$/ }).click();
  await expect(ventana(page).getByRole("textbox", { name: "minutos" })).toHaveValue("25");
  await ventana(page).getByRole("button", { name: "Quitar paseo" }).click();
  await page.locator("[data-toast]").filter({ hasText: "Se quitó el paseo" }).getByRole("button", { name: "Deshacer" }).click();
  await expect(paseo(page)).toHaveAccessibleName("Paseo, hecho · 25 min");
});

test("sin conexión se guarda en el teléfono y se manda al volver", async ({ page, context }) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await conPaseo(page, "paseo-sin-red");
  await paseo(page).click();
  await context.setOffline(true);
  await ventana(page).getByRole("button", { name: "Comenzar" }).click();
  await expect(ventana(page).getByRole("timer")).toHaveText("0:01");
  await ventana(page).getByRole("button", { name: "Terminar" }).click();
  await expect(ventana(page).getByText("Sin conexión. Se guarda solo en cuanto vuelva.")).toBeVisible();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await context.setOffline(false);
  await expect(paseo(page)).toHaveAccessibleName("Paseo, hecho · 1 min");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("paseo")))).toEqual([]);
});

test("en computadora: anotar uno que ya pasó, en una ventana al centro", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1440, height: 900 });
  await conPaseo(page, "paseo-anotar");
  await paseo(page).click();
  await ventana(page).getByRole("button", { name: "Ver más" }).click();
  await ventana(page).getByRole("button", { name: "Michi" }).click();
  await sinViolaciones(page);
  const caja = (await ventana(page).boundingBox())!;
  expect(Math.abs(caja.x + caja.width / 2 - 720)).toBeLessThan(10);
  await ventana(page).getByRole("button", { name: "Ya regresamos, anotar el tiempo" }).click();
  const minutos = ventana(page).getByRole("textbox");
  await expect(minutos).toHaveValue("30");
  await minutos.fill("42");

  // Cerrarla con los minutos cambiados pregunta antes; «Seguir editando» los conserva.
  const aviso = page.getByRole("dialog", { name: "¿Salir sin guardar?" });
  await ventana(page).locator("section:not([hidden])").getByRole("button", { name: "Cerrar" }).click();
  await aviso.getByRole("button", { name: "Seguir editando" }).click();
  await expect(aviso).toBeHidden();
  await expect(minutos).toHaveValue("42");
  await page.keyboard.press("Escape");
  await aviso.getByRole("button", { name: "Salir sin guardar" }).click();
  await expect(ventana(page)).toHaveCount(0);
  await expect(paseo(page)).toHaveAccessibleName("Paseo, hoy");

  // Al volver, no queda nada de lo anterior, y sin cambios se cierra sin preguntar.
  await paseo(page).click();
  await ventana(page).getByRole("button", { name: "Ya regresamos, anotar el tiempo" }).click();
  await expect(minutos).toHaveValue("30");
  await ventana(page).locator("section:not([hidden])").getByRole("button", { name: "Cerrar" }).click();
  await expect(ventana(page)).toHaveCount(0);
  await paseo(page).click();
  await ventana(page).getByRole("button", { name: "Ya regresamos, anotar el tiempo" }).click();
  await minutos.fill("42");
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(paseo(page)).toHaveAccessibleName("Paseo, hecho · 42 min");

  // En curso, la tarjeta va debajo del menú, en el lugar del anuncio.
  await paseo(page).click();
  await ventana(page).getByRole("button", { name: "Comenzar" }).click();
  await ventana(page).getByRole("button", { name: "Minimizar" }).click();
  await expect(tarjeta(page)).toBeVisible();
  const lugar = (await tarjeta(page).boundingBox())!;
  expect(lugar.x + lugar.width).toBeLessThan(260);
  await sinViolaciones(page);

  // Con las animaciones quitadas, nada se mueve solo.
  await page.evaluate(() => (document.documentElement.dataset.motion = "off"));
  await tarjeta(page).click();
  await expect(ventana(page).getByRole("timer")).toBeVisible();
  const moviendose = await page.evaluate(() => document.getAnimations().filter((one) => one.playState === "running" && document.querySelector("dialog[open]")?.contains((one.effect as KeyframeEffect).target)).length);
  expect(moviendose).toBe(0);
});

test("un paseo guardado se ve en su diario, con su duración", async ({ page }) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  const id = await conPaseo(page, "paseo-diario");
  await paseo(page).click();
  await ventana(page).getByRole("button", { name: "Ya regresamos, anotar el tiempo" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(paseo(page)).not.toHaveAccessibleName("Paseo, hoy");

  await page.goto(`/mis-mascotas/${id}/diario`);
  await expect(page.getByRole("heading", { name: "Su semana" })).toBeVisible();
  // «Su semana» va dos veces según el ancho: sus dibujos no pueden compartir identificadores, o salen cortados.
  expect(await page.evaluate(() => [...document.querySelectorAll("svg [id]")].map((node) => node.id).filter((one, n, all) => all.indexOf(one) !== n))).toEqual([]);
  await page.getByRole("button", { name: /^Ver: .*Sin anotar cómo estuvo/ }).click();
  const dia = page.getByRole("dialog");
  await expect(dia.getByRole("listitem")).toContainText(["Paseo"]);
  await expect(dia.getByRole("listitem")).toContainText(["30 min"]);
  await sinViolaciones(page);
  await dia.getByRole("button", { name: "Anotar cómo estuvo" }).click();
  await expect(page.getByRole("dialog", { name: "¿Cómo está Thor?" })).toBeVisible();
});

test("desde Inicio: el paseo se comienza en lugar de marcarse", async ({ page }) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await conPaseo(page, "paseo-inicio");
  await page.goto("/");
  const rutina = page.getByRole("region", { name: /^Rutinas? de hoy$/ });
  await expect(rutina).toContainText("Paseo");
  await expect(rutina.getByRole("button", { name: /^Marcar como hecho/ })).toHaveCount(0);
  await sinViolaciones(page);
  await rutina.getByRole("button", { name: "Comenzar" }).click();
  await expect(ventana(page).getByRole("button", { name: "Thor" })).toHaveAttribute("aria-pressed", "true");
  await expect(ventana(page).getByRole("button", { name: "Nala" })).toHaveAttribute("aria-pressed", "false");
  await ventana(page).getByRole("button", { name: "Comenzar" }).click();
  await ventana(page).getByRole("button", { name: "Minimizar" }).click();

  // En curso, el mismo botón regresa a él.
  await sinViolaciones(page);
  await rutina.getByRole("button", { name: "En curso" }).click();
  await ventana(page).getByRole("button", { name: "Terminar" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(rutina).toHaveCount(0);
});
