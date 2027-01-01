import { expect, type Page, test } from "@playwright/test";
import { addRhythm, nextDay, type Plan, turnOf } from "../../src/domain/routines/routines";
import { type Chore, choreNow, walkNow } from "../../src/features/routines/chores";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/** Rutinas (hito 7, maqueta aprobada el 28 dic 2026) contra Supabase local. */
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "escritorio", "Cambia de tamaño por su cuenta: basta un navegador.");
});
test.use({ timezoneId: "America/Mazatlan" });

const ventana = (page: Page) => page.getByRole("dialog", { name: /^(Su rutina|¿Qué le toca a Thor\?)$/ });
const aviso = (page: Page, texto: string) => page.locator("[data-toast]").filter({ hasText: texto });
const rutinas = (page: Page) => page.getByRole("region", { name: "Sus rutinas" });

test("la siguiente fecha: desde que se hizo, nunca en el pasado", () => {
  const plan = (value: Partial<Plan>): Plan => ({ rhythm: { schedule: "daily" }, startsOn: "2026-12-01", lastDoneOn: null, doneSinceSaved: false, ...value });
  const hoy = "2026-12-29"; // martes
  expect(nextDay(plan({}), hoy)).toBe(hoy);
  expect(nextDay(plan({ lastDoneOn: hoy }), hoy)).toBe("2026-12-30");
  expect(nextDay(plan({ startsOn: "2027-01-05" }), hoy)).toBe("2027-01-05");
  const dias = { schedule: "weekdays", weekdays: [1, 4] } as const;
  expect(nextDay(plan({ rhythm: dias }), hoy)).toBe("2026-12-31");
  expect(nextDay(plan({ rhythm: dias, lastDoneOn: "2026-12-31" }), "2026-12-31")).toBe("2027-01-04");
  const mes = { schedule: "every", count: 4, unit: "week" } as const;
  expect(nextDay(plan({ rhythm: mes, lastDoneOn: "2026-12-10" }), hoy)).toBe("2027-01-07");
  // Lo que ya pasó toca hoy, no está atrasado.
  expect(nextDay(plan({ rhythm: mes, lastDoneOn: "2026-10-01" }), hoy)).toBe(hoy);
  // Se adelantó a la primera: cuenta desde ese día. Si después se corrigió la fecha, manda la corrección.
  expect(nextDay(plan({ rhythm: mes, startsOn: "2027-01-02", lastDoneOn: hoy, doneSinceSaved: true }), hoy)).toBe("2027-01-26");
  expect(nextDay(plan({ rhythm: mes, startsOn: "2027-01-02", lastDoneOn: hoy }), hoy)).toBe("2027-01-02");
  // Le falta la noche: todavía toca hoy, también en ciertos días.
  expect(nextDay(plan({ lastDoneOn: hoy, partial: true }), hoy)).toBe(hoy);
  expect(nextDay(plan({ rhythm: dias, lastDoneOn: "2026-12-31", partial: true }), "2026-12-31")).toBe("2026-12-31");
  expect(addRhythm("2027-01-31", 1, "month")).toBe("2027-02-28");
  expect(addRhythm("2026-11-30", 3, "month")).toBe("2027-02-28");
  expect(turnOf({ ...plan({ rhythm: mes, lastDoneOn: "2026-12-15" }), savedOn: "2026-12-01" }, hoy)).toEqual({ next: "2027-01-12", days: 14, done: false, progress: 0.5 });
});

test("en Inicio, la de ahora; lo que ya pasó no se reclama", () => {
  const una = (key: string, time: string | null, done = false) => ({ key, time, done, canMark: true }) as Chore;
  const todas = [una("desayuno", "08:00"), una("cena", "19:00"), una("cepillado", null)];
  expect(choreNow(todas, "08:30")?.key).toBe("desayuno");
  expect(choreNow(todas, "13:00")?.key).toBe("cepillado");
  expect(choreNow(todas, "18:00")?.key).toBe("cena");
  expect(choreNow(todas.slice(0, 2), "13:00")?.key).toBe("cena");
  expect(choreNow([una("desayuno", "08:00")], "13:00")).toBeNull();
  expect(choreNow([una("cepillado", null, true)], "13:00")).toBeNull();
});

test("en Inicio, el paseo que falta está a la mano a cualquier hora", () => {
  const paseo = (time: string | null, done = false) => ({ key: `${time}`, time, done, canMark: true, art: { kind: "walk" }, pets: "Hela y Zeus", detail: `${time} · Hela y Zeus` }) as Chore;
  // El de la mañana ya está: a mediodía se ofrece el de la noche.
  expect(walkNow([paseo("06:00", true), paseo("19:00")], "12:48")?.key).toBe("19:00");
  expect(walkNow([paseo("06:00"), paseo("19:00")], "07:30")?.key).toBe("06:00");
  expect(walkNow([paseo("06:00"), paseo("19:00")], "12:48")?.key).toBe("19:00");
  // Pasada su hora se ofrece sin reclamar.
  expect(walkNow([paseo("06:00", true), paseo("19:00")], "22:30")?.detail).toBe("Hela y Zeus");
  expect(walkNow([paseo(null)], "12:48")?.key).toBe("null");
  expect(walkNow([paseo("06:00", true), paseo("19:00", true)], "12:48")).toBeNull();
});

test("agregar, marcar, cambiar, quitar y deshacer; Agenda e Inicio", async ({ page }) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("rutinas"));
  const nala = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  await registrarMascota(page, { nombre: "Michi", especie: "Gato" });
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });

  // Sin ninguna, propone; un toque lleva directo a su frase.
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  const ideas = page.getByRole("region", { name: "¿Le sumas una rutina?" });
  await expect(ideas.getByRole("listitem")).toHaveText(["Paseo", "Baño", "Cepillado"]);
  await sinViolaciones(page);
  await ideas.getByRole("button", { name: "Baño" }).click();
  await ventana(page).getByRole("button", { name: "Thor", exact: true }).click();
  // A Michi no suele tocarle baño: está en «Ver más».
  await expect(ventana(page).getByRole("group", { name: "¿Para quién?" }).getByRole("button")).toHaveText([/Thor$/, /Nala$/, "Ver más"]);
  await ventana(page).getByRole("button", { name: "Nala", exact: true }).click();
  await ventana(page).getByRole("button", { name: "cada 4 semanas" }).click();
  await ventana(page).getByRole("button", { name: "Más", exact: true }).click();
  await sinViolaciones(page);
  await expect(ventana(page).getByText(/Baño\s*para\s*Thor y Nala\s*cada 5 semanas\s*desde hoy/)).toBeVisible();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(aviso(page, "Su rutina quedó guardada")).toBeVisible();

  // «Otra» pide su nombre y ciertos días.
  await rutinas(page).getByRole("button", { name: "Agregar" }).click();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Otra", exact: true }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(ventana(page).getByText("Escribe qué rutina es.")).toBeVisible();
  await ventana(page).getByLabel("¿Qué es?").fill("Limpiar orejas");
  await ventana(page).getByRole("button", { name: "cada semana" }).click();
  await ventana(page).getByRole("button", { name: "Ciertos días" }).click();
  for (const dia of ["Martes", "Miércoles", "Viernes", "Sábado", "Domingo"]) await ventana(page).getByRole("button", { name: dia }).click();
  await ventana(page).getByRole("button", { name: "todos los días", exact: true }).click();
  await ventana(page).getByRole("button", { name: "a cualquier hora" }).click();
  await ventana(page).getByRole("button", { name: /^Noche/ }).click();
  await ventana(page).getByRole("combobox", { name: "Hora de la noche" }).click();
  await page.getByRole("option", { name: "23:30" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(ventana(page)).toBeHidden();
  const orejas = rutinas(page).getByRole("button", { name: /^Limpiar orejas,/ });
  await expect(orejas).toHaveAccessibleName("Limpiar orejas, hoy, 23:30");

  // Marcar vale para las dos, y se desmarca; sigue al recargar.
  const bano = rutinas(page).getByRole("button", { name: /^Baño,/ });
  await bano.click();
  await expect(bano).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle");
  await page.goto(`/mis-mascotas/${nala}?vista=dia`);
  await expect(bano).toHaveAttribute("aria-pressed", "true");
  await bano.click();
  await expect(bano).toHaveAccessibleName("Baño, hoy");
  await page.waitForLoadState("networkidle");
  await sinViolaciones(page);

  // Sus comidas, con recordatorio, se juntan con las rutinas de hoy.
  await page.getByRole("button", { name: "Armar su plato" }).click();
  const plato = page.getByRole("dialog", { name: "El plato de Nala" });
  await plato.getByRole("switch", { name: "Recordarme sus comidas" }).click();
  await plato.getByRole("button", { name: "Listo" }).click();
  await expect(plato).toBeHidden();

  await page.goto("/agenda");
  const hoy = page.getByRole("region", { name: "Rutinas de hoy" });
  await expect(hoy.getByRole("listitem")).toHaveCount(4);
  const cena = hoy.getByRole("button", { name: /^Cena/ });
  await expect(cena).toHaveText(/Cena\s*19:00 · Nala/);
  await cena.click();
  await expect(cena).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle");
  await cena.click();
  await expect(cena).toHaveAttribute("aria-pressed", "false");
  await page.waitForLoadState("networkidle");
  await sinViolaciones(page);
  // Nunca cuentan como atrasadas ni como cuidados.
  await expect(page.getByText("Hoy no tienes cuidados")).toBeVisible();
  await page.getByRole("button", { name: "Filtrar por tipo" }).click();
  await page.getByRole("button", { name: "Vacunas" }).click();
  await expect(hoy).toHaveCount(0);
  await page.getByRole("button", { name: "Rutinas", exact: true }).click();
  await expect(hoy).toBeVisible();
  await page.getByRole("button", { name: "Michi", exact: true }).click();
  await expect(hoy).toHaveCount(0);

  // En Inicio, solo una; al marcarla se puede deshacer.
  await page.goto("/");
  const una = page.getByRole("region", { name: /^Rutinas? de hoy$/ });
  await expect(una.getByRole("button", { name: /^Marcar como hecho/ })).toHaveCount(1);
  await sinViolaciones(page);
  const boton = una.getByRole("button", { name: /^Marcar como hecho/ });
  const cual = (await boton.getAttribute("aria-label"))!;
  await boton.click();
  await expect(una.getByRole("button", { name: cual })).toHaveCount(0);
  await aviso(page, "Listo:").getByRole("button", { name: "Deshacer" }).click();
  await expect(una.getByRole("button", { name: cual })).toBeVisible();

  // Cambiar quién la lleva, quitar y deshacer.
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  await rutinas(page).getByRole("button", { name: "Cambiar Baño" }).click();
  await ventana(page).getByRole("button", { name: "Thor y Nala" }).click();
  await ventana(page).getByRole("button", { name: "Nala", exact: true }).click();
  await ventana(page).getByRole("switch", { name: "Avisarme ese día" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(ventana(page)).toBeHidden();
  await rutinas(page).getByRole("button", { name: "Cambiar Limpiar orejas" }).click();
  await ventana(page).getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(orejas).toHaveCount(0);
  await aviso(page, "Se quitó su rutina").getByRole("button", { name: "Deshacer" }).click();
  await expect(orejas).toBeVisible();
  await page.goto(`/mis-mascotas/${nala}?vista=dia`);
  await expect(page.getByRole("region", { name: "¿Le sumas una rutina?" })).toBeVisible();

  // Sin aviso, no sale en la Agenda.
  await page.goto("/agenda");
  await expect(hoy.getByRole("button", { name: /^Baño/ })).toHaveCount(0);

  for (const tamano of [{ width: 360, height: 640 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(tamano);
    for (const ruta of [`/mis-mascotas/${id}?vista=dia`, "/agenda", "/"]) {
      await page.goto(ruta);
      await sinViolaciones(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
});

test("varias veces al día: cada momento se marca aparte", async ({ page }) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("rutina-momentos"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  await page.getByRole("region", { name: "¿Le sumas una rutina?" }).getByRole("button", { name: "Paseo" }).click();
  await ventana(page).getByRole("button", { name: "a cualquier hora" }).click();
  await ventana(page).getByRole("button", { name: /^Mañana/ }).click();
  await ventana(page).getByRole("button", { name: /^Noche/ }).click();
  await expect(ventana(page).getByRole("button", { name: "mañana y noche" })).toBeVisible();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Listo" }).click();

  const paseo = rutinas(page).getByRole("button", { name: /^Paseo,/ });
  const manana = rutinas(page).getByRole("button", { name: "En la mañana, 8:00" });
  const noche = rutinas(page).getByRole("button", { name: "En la noche, 19:00" });
  await expect(paseo).toHaveAccessibleName("Paseo, hoy, 2 veces");
  await manana.click();
  await expect(manana).toHaveAttribute("aria-pressed", "true");
  await expect(noche).toHaveAttribute("aria-pressed", "false");
  await expect(paseo).toHaveAccessibleName("Paseo, 1 de 2");
  // Mientras falte uno, su dibujo abre el paseo (paseo.spec.ts).
  await expect(paseo).toHaveAttribute("aria-haspopup", "dialog");
  await page.waitForLoadState("networkidle");
  await sinViolaciones(page);

  // En la Agenda, cada una es la suya; la de la noche completa el día.
  await page.goto("/agenda");
  const hoy = page.getByRole("region", { name: "Rutinas de hoy" }).getByRole("button", { name: /^Paseo/ });
  await expect(hoy).toHaveText([/8:00 · Thor/, /19:00 · Thor/]);
  await expect(hoy.first()).toHaveAttribute("aria-pressed", "true");
  await hoy.last().click();
  await expect(hoy.last()).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle");
  await page.goto(`/mis-mascotas/${id}?vista=dia`);
  await expect(paseo).toHaveAccessibleName("Paseo, hecho");

  // Su dibujo la desmarca y vuelve a marcar lo que falta.
  await paseo.click();
  await expect(paseo).toHaveAccessibleName("Paseo, 1 de 2");
  await expect(noche).toHaveAttribute("aria-pressed", "false");
  await page.waitForLoadState("networkidle");

  // Quitarla y deshacer conserva lo de hoy.
  await rutinas(page).getByRole("button", { name: "Cambiar Paseo" }).click();
  await ventana(page).getByRole("button", { name: "Quitar", exact: true }).click();
  await aviso(page, "Se quitó su rutina").getByRole("button", { name: "Deshacer" }).click();
  await expect(paseo).toHaveAccessibleName("Paseo, 1 de 2");
  await expect(manana).toHaveAttribute("aria-pressed", "true");
});

test("«Ver más»: un gato que pasea, junto con el perro", async ({ page }) => {
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("rutina-ver-mas"));
  const michi = await registrarMascota(page, { nombre: "Michi", especie: "Gato" });
  const thor = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });

  await page.goto(`/mis-mascotas/${michi}?vista=dia&rutina=1`);
  const elegir = page.getByRole("dialog", { name: "¿Qué le toca a Michi?" });
  await expect(elegir.getByRole("button", { name: "Arenero" })).toBeVisible();
  await expect(elegir.getByRole("button", { name: "Paseo" })).toHaveCount(0);
  await elegir.getByRole("button", { name: "Ver más" }).click();
  await sinViolaciones(page);
  await elegir.getByRole("button", { name: "Paseo" }).click();
  await ventana(page).getByRole("button", { name: "Michi", exact: true }).click();
  await ventana(page).getByRole("group", { name: "¿Para quién?" }).getByRole("button", { name: "Thor" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(rutinas(page).getByRole("button", { name: /^Paseo,/ })).toBeVisible();

  // Y al revés: desde el paseo del perro se suma al gato.
  await page.goto(`/mis-mascotas/${thor}?vista=dia`);
  await rutinas(page).getByRole("button", { name: "Cambiar Paseo" }).click();
  await ventana(page).getByRole("button", { name: /Michi y Thor|Thor y Michi/ }).click();
  await ventana(page).getByRole("group", { name: "¿Para quién?" }).getByRole("button", { name: "Michi" }).click();
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(ventana(page)).toBeHidden();
  await rutinas(page).getByRole("button", { name: "Cambiar Paseo" }).click();
  await ventana(page).getByRole("button", { name: "Thor", exact: true }).click();
  const quienes = ventana(page).getByRole("group", { name: "¿Para quién?" });
  await quienes.getByRole("button", { name: "Ver más" }).click();
  await quienes.getByRole("button", { name: "Michi" }).click();
  await expect(quienes.getByRole("button", { name: "Michi" })).toHaveAttribute("aria-pressed", "true");
});

test("«Rutina» en Registrar abre la ventana en «Día a día»", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("rutina-registrar"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  await page.goto("/");
  await page.getByRole("region", { name: "Registro rápido" }).getByRole("link", { name: "Rutina" }).click();
  await expect(ventana(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}\\?vista=dia$`));
  await ventana(page).getByRole("button", { name: "Cerrar" }).click();
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await page.getByRole("dialog", { name: "¿Qué quieres registrar?" }).getByRole("link", { name: "Rutina" }).click();
  await expect(ventana(page)).toBeVisible();
});
