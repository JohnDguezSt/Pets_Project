import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { elegir, fechaEnFrase, parte, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Citas con el veterinario (hito 6, paso 3) contra Supabase LOCAL. Crean
 * cuentas con correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

const ZONA = "America/Mazatlan";
test.use({ timezoneId: ZONA });

const hoyEn = (zona: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date());
const dentroDe = (dias: number, zona = ZONA) => new Date(Date.parse(hoyEn(zona)) + dias * 86_400_000).toISOString().slice(0, 10);

async function comoPersona(correo: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA });
  expect(error).toBeNull();
  return supabase;
}

const aviso = (page: Page, texto: string) => page.locator("[aria-live]").filter({ hasText: texto }).filter({ visible: true });

test("agendar desde el perfil, preparar la cita, cambiarla y cancelarla", async ({ page, browser }, info) => {
  test.slow();
  const correo = correoDePrueba("citas");
  await crearCuentaConfirmada(page, correo);
  const thor = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  const supabase = await comoPersona(correo);
  const vet = { name: "Dra. Elena Prueba", clinic: "Clínica Ejemplo", phone: "667 000 0000", address: "Calle de Ejemplo 123" };
  expect((await supabase.rpc("save_veterinarian", { p_id: null, p_input: vet, p_animal_ids: [thor] })).error).toBeNull();

  // La ventana «Registrar» lleva a la cita, con su veterinario habitual ya puesto.
  await page.goto(`/mis-mascotas/${thor}`);
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Cita", exact: true }).click();
  const ventana = page.getByRole("dialog", { name: "Cita para Thor" });
  await expect(ventana.getByRole("button", { name: `¿Con quién?: ${vet.name}` })).toBeVisible();
  await expect(ventana.getByText("no la reserva en la clínica")).toBeVisible();
  await ventana.getByRole("button", { name: "Agendar cita" }).click();
  await expect(ventana.getByText("Elige el día de la cita.")).toBeVisible();
  await sinViolaciones(page);

  await parte(ventana, "¿A qué va?");
  await ventana.getByRole("radio", { name: "Seguimiento" }).check();
  await fechaEnFrase(page, "¿Qué día?", dentroDe(4), "Otro día");
  await parte(ventana, "¿A qué hora?");
  await elegir(page, "Otra hora", "11:30");
  await ventana.getByRole("button", { name: "Agregar un detalle" }).click();
  await ventana.getByLabel(/^Detalle/).fill("Revisar cómo va el oído");
  const pregunta = ventana.getByLabel(/^Preguntas para el veterinario/);
  await pregunta.fill("¿Ya podemos dejar las gotas?");
  await pregunta.press("Enter");
  await pregunta.fill("Sobra");
  await ventana.getByRole("button", { name: "Agregar", exact: true }).click();
  await ventana.getByRole("button", { name: "Quitar pregunta: Sobra" }).click();
  // La que se quedó escrita también se guarda.
  await pregunta.fill("¿Cuánto debe comer?");
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("ventana.png") });
  await ventana.getByRole("button", { name: "Agendar cita" }).click();

  await expect(page).toHaveURL(/\/citas\/[0-9a-f-]{36}/);
  const cita = new URL(page.url()).pathname;
  await expect(aviso(page, "Cita agendada. La verás en Inicio y en la Agenda")).toBeVisible();
  await expect(page.getByText("Cita con el veterinario, en 4 días")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Seguimiento" })).toBeVisible();
  await expect(page.getByText("a las 11:30")).toBeVisible();
  await expect(page.getByText("Sobra", { exact: true })).toHaveCount(0);
  await expect(page.getByText("¿Cuánto debe comer?")).toBeVisible();
  await expect(page.getByRole("link", { name: `Llamar a ${vet.name}` })).toHaveAttribute("href", "tel:6670000000");
  await expect(page.getByRole("link", { name: /Ficha para el veterinario/ })).toBeVisible();

  // Las preguntas se guardan solas.
  await page.getByLabel("Pregunta nueva").fill("¿Le toca alguna vacuna?");
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await page.getByRole("button", { name: "Quitar pregunta: ¿Cuánto debe comer?" }).click();
  await expect(async () => {
    const { data } = await supabase.from("appointments").select("questions").single();
    expect(data!.questions).toEqual(["¿Ya podemos dejar las gotas?", "¿Le toca alguna vacuna?"]);
  }).toPass({ timeout: 10_000 });
  await expect(aviso(page, "Cita agendada")).toHaveCount(0, { timeout: 10_000 });
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("cita.png"), fullPage: true });

  // El archivo para el calendario del teléfono.
  const bajada = page.waitForEvent("download");
  await page.getByRole("link", { name: "Añadir a mi calendario" }).click();
  await (await bajada).saveAs(info.outputPath("cita.ics"));
  const ics = readFileSync(info.outputPath("cita.ics"), "utf8").replace(/\r\n /g, "");
  expect(ics).toContain(`DTSTART:${dentroDe(4).replace(/-/g, "")}T183000Z`);
  expect(ics).toContain("SUMMARY:Cita de Thor: seguimiento");
  expect(ics).toContain("LOCATION:Dra. Elena Prueba\\, Clínica Ejemplo\\, Calle de Ejemplo 123");
  expect(ics).toContain("1. ¿Ya podemos dejar las gotas?");

  // Otra cuenta no la ve ni puede bajarla.
  const otra = await browser.newPage();
  await crearCuentaConfirmada(otra, correoDePrueba("ajena"));
  expect((await otra.request.get(`${cita}/calendario`)).status()).toBe(404);
  await otra.goto(cita);
  await expect(otra.getByRole("heading", { level: 1, name: "Seguimiento" })).toHaveCount(0);
  await otra.close();

  // Cambiarla: sin hora y con otro veterinario, que se recuerda.
  await page.getByRole("button", { name: "Cambiar cita" }).click();
  const cambio = page.getByRole("dialog", { name: "Cambiar cita" });
  await expect(cambio.getByLabel(/^Detalle/)).toHaveValue("Revisar cómo va el oído");
  // La lista abre en la hora elegida desde la primera vez.
  await parte(cambio, "¿A qué hora?");
  const hora = cambio.getByRole("combobox", { name: "Otra hora" });
  await hora.click();
  await expect(page.getByRole("option", { name: "11:30" })).toBeInViewport();
  await hora.click();
  await fechaEnFrase(page, "¿Qué día?", dentroDe(1), "Otro día");
  await parte(cambio, "¿A qué hora?");
  await cambio.getByRole("button", { name: "Sin hora", exact: true }).click();
  await parte(cambio, "¿Con quién?");
  await cambio.getByRole("combobox", { name: /¿Con quién\?/ }).fill("Hospital Muestra");
  await cambio.getByLabel(/^Detalle/).fill("");
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("cambiar.png") });
  await cambio.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(cambio).toBeHidden();
  await expect(aviso(page, "Cita actualizada")).toBeVisible();
  await expect(page.getByText("Cita con el veterinario, es mañana")).toBeVisible();
  await expect(page.getByText("sin hora").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Completar sus datos" }).click();
  const datos = page.getByRole("dialog", { name: "Editar veterinario" });
  await expect(datos.getByLabel(/^Nombre/)).toHaveValue("Hospital Muestra");
  await datos.getByRole("button", { name: "Cerrar" }).click();

  // Está en el perfil y en Inicio.
  await page.goto(`/mis-mascotas/${thor}`);
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText(/Mañana.*Cita de seguimiento/);
  await page.screenshot({ path: info.outputPath("perfil.png"), fullPage: true });
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Mañana.*Cita de seguimiento/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath("inicio.png"), fullPage: true });

  // Cancelarla desde su página lleva a la Agenda, donde ya no está.
  await page.goto(cita);
  await page.getByRole("button", { name: "Cancelar", exact: true }).filter({ visible: true }).click();
  const cancelar = page.getByRole("dialog", { name: "¿Cancelar la cita?" });
  await expect(cancelar.getByText("Avísale también a la clínica")).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("cancelar.png") });
  await cancelar.getByRole("button", { name: "Cancelar cita" }).click();
  await expect(page).toHaveURL(/\/agenda/);
  await expect(aviso(page, "La cita se quitó de tu Agenda")).toBeVisible();
  await expect(page.getByText("Cita de seguimiento").filter({ visible: true })).toHaveCount(0);
  await page.goto(cita);
  await expect(page.getByText("Cita cancelada")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cambiar cita" })).toHaveCount(0);
  await sinViolaciones(page);
});

test("en la Agenda: su filtro, sus opciones y las que ya pasaron, que no cuentan como atraso", async ({ page }, info) => {
  test.slow();
  const correo = correoDePrueba("citas-agenda");
  await crearCuentaConfirmada(page, correo);
  const supabase = await comoPersona(correo);
  const thor = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  const michi = await registrarMascota(page, { nombre: "Michi", especie: "Gato" });
  const agendar = async (animal: string, input: Record<string, unknown>) =>
    expect((await supabase.rpc("schedule_appointment", { p_animal_id: animal, p_input: input })).error).toBeNull();

  // Una cita solo se agenda a partir de hoy: con la zona más atrasada y la persona en la más adelantada, ya pasó.
  const lejos = "Pacific/Pago_Pago";
  await agendar(thor, { reason: "checkup", scheduled_on: hoyEn(lejos), scheduled_time: "09:00", time_zone: lejos });
  const { data: persona } = await supabase.from("parties").select("id").single();
  expect((await supabase.from("parties").update({ time_zone: "Pacific/Kiritimati" }).eq("id", persona!.id)).error).toBeNull();
  await agendar(michi, { reason: "surgery", scheduled_on: dentroDe(3, "Pacific/Kiritimati"), scheduled_time: "08:30", veterinarian: "Clínica Muestra" });
  const { data: vacuna, error } = await supabase.rpc("record_health", {
    p_animal_id: michi,
    p_kind: "vaccine",
    p_occurred_on: dentroDe(-400),
    p_occurred_precision: "day",
    p_details: { vaccine_name: "Rabia", next_due_on: dentroDe(-35) },
  });
  expect(error).toBeNull();
  expect(vacuna).toBeTruthy();

  await page.goto("/agenda");
  const pasaron = page.getByRole("region", { name: "Ya pasaron" });
  await expect(pasaron).toContainText("¿Cómo les fue?");
  await expect(page.getByRole("main")).toContainText("1 atrasado");
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("agenda.png"), fullPage: true });
  await page.getByRole("button", { name: "Citas", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Rabia" })).toHaveCount(0);
  await expect(page.getByText("Cirugía").filter({ visible: true })).toBeVisible();

  // En celular, las opciones salen en una hoja.
  await page.setViewportSize(TELEFONO);
  await page.getByRole("listitem").getByRole("button", { name: /^Cirugía/ }).click();
  let hoja = page.getByRole("dialog", { name: "Cirugía" });
  await expect(hoja).toContainText("Clínica Muestra");
  await expect(hoja.getByRole("link", { name: "Ver la cita" })).toBeVisible();
  await expect(hoja.getByRole("link", { name: "Añadir a mi calendario" })).toHaveAttribute("href", /\/calendario$/);
  await expect(hoja.getByRole("button", { name: "Posponer" })).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("opciones-celular.png") });
  await hoja.getByRole("button", { name: "Cambiar cita" }).click();
  const cambio = page.getByRole("dialog", { name: "Cambiar cita" });
  await parte(cambio, "¿A qué va?");
  await cambio.getByRole("radio", { name: "Estudios" }).check();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("cambiar-celular.png") });
  await cambio.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(aviso(page, "Cita actualizada")).toBeVisible();
  await expect(page.getByText("Cita para estudios").filter({ visible: true })).toBeVisible();

  // La que pasó: su página dice lo que falta, y «No fuimos» la quita.
  await pasaron.getByRole("button", { name: /^Revisión general/ }).click();
  await page.getByRole("dialog", { name: "Revisión general" }).getByRole("link", { name: "Ver la cita" }).click();
  await expect(page.getByText(/Cita con el veterinario, fue (ayer|hace 2 días)/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Contar cómo les fue" })).toBeEnabled();
  await expect(page.getByRole("heading", { name: "Para llevar" })).toHaveCount(0);
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("pasada-celular.png"), fullPage: true });
  await page.goto("/mis-mascotas");
  await expect(page.getByRole("link", { name: /Michi.*Atrasado/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Thor.*Atrasado/ })).toHaveCount(0);
  await page.goto("/agenda");
  await pasaron.getByRole("button", { name: /^Revisión general/ }).click();
  await page.getByRole("dialog", { name: "Revisión general" }).getByRole("button", { name: "No fuimos" }).click();
  const noFueron = page.getByRole("dialog", { name: "¿No fueron a la cita?" });
  await expect(noFueron.getByText("Avísale también a la clínica")).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("no-fuimos-celular.png") });
  await noFueron.getByRole("button", { name: "No fuimos" }).click();
  await expect(aviso(page, "La cita se quitó de tu Agenda")).toBeVisible();
  await expect(pasaron).toHaveCount(0);

  // El refuerzo de una vacuna ya pasó: sus opciones llevan a agendar, con el motivo escrito.
  await page.getByRole("region", { name: "Lo que sigue" }).getByRole("button", { name: /^Vacuna/ }).click();
  hoja = page.getByRole("dialog", { name: "Rabia" });
  await hoja.getByRole("link", { name: "Agendar cita" }).click();
  await expect(page.getByRole("button", { name: "¿A qué va?: vacunas" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByLabel(/^Detalle/).filter({ visible: true })).toHaveValue("Refuerzo de Rabia");
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("agendar-celular.png"), fullPage: true });
  await fechaEnFrase(page, "¿Qué día?", dentroDe(2, "Pacific/Kiritimati"), "Otro día");
  await page.getByRole("button", { name: "Agendar cita" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/citas\//);
  await expect(page.getByText("Todavía no dices con quién.")).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath("cita-celular.png"), fullPage: true });

  // Desde Inicio, «Cita» pregunta para quién.
  await page.goto("/");
  await page.getByRole("region", { name: "Registro rápido" }).getByRole("button", { name: "Cita" }).click();
  await page.screenshot({ path: info.outputPath("inicio-celular.png"), fullPage: true });
  await page.getByRole("dialog", { name: "¿Para qué mascota?" }).getByRole("link", { name: "Thor" }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${thor}/registrar/cita$`));
  await page.getByRole("button", { name: "Agregar un detalle" }).filter({ visible: true }).click();
  await expect(page.getByLabel(/^Detalle/).filter({ visible: true })).toHaveValue("");
});
