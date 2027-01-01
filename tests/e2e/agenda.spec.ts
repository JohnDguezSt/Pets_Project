import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { givenInstant } from "../../src/features/agenda/zoned";
import { correoDePrueba } from "./helpers/correo";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Agenda (maqueta aprobada el 28 dic 2026): lo que sigue, grupos, tira de días, filtros,
 * marcar y desmarcar, y las opciones de cada aviso (leer, posponer, archivar,
 * eliminar), iguales en Inicio; contra Supabase LOCAL. Crean cuentas con
 * correo: solo en escritorio, también con pantalla de teléfono.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

/** Fecha civil de hoy en Mazatlán (AAAA-MM-DD). */
const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());

/** Dentro de `dias` días, en fecha civil. */
const dentroDe = (dias: number) => new Date(Date.parse(hoy()) + dias * 86_400_000).toISOString().slice(0, 10);

async function comoPersona(correo: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA });
  expect(error).toBeNull();
  return supabase;
}

type Supabase = Awaited<ReturnType<typeof comoPersona>>;

async function tratamiento(supabase: Supabase, animal: string, input: Record<string, unknown>) {
  const base = { dose_unit: "tablet", dose_amount: 1, starts_on: hoy(), duration_days: 3, time_zone: "America/Mazatlan" };
  const { data, error } = await supabase.rpc("create_treatment", { p_animal_id: animal, p_input: { ...base, ...input } });
  expect(error).toBeNull();
  return data as string;
}

async function vacuna(supabase: Supabase, animal: string, nombre: string, proxima: string) {
  const { error } = await supabase.rpc("record_health", {
    p_animal_id: animal,
    p_kind: "vaccine",
    p_occurred_on: dentroDe(-300),
    p_occurred_precision: "day",
    p_details: { vaccine_name: nombre, next_due_on: proxima },
  });
  expect(error).toBeNull();
}

const grupo = (page: Page, nombre: string | RegExp) => page.getByRole("region", { name: nombre });
const fila = (page: Page, texto: string | RegExp) => page.getByRole("listitem").filter({ hasText: texto });
const estado = (page: Page, nombre: string) => page.getByRole("group", { name: "Estado" }).getByRole("button", { name: nombre });
/** Lo que se toca de un cuidado de la lista para ver sus opciones. */
const cuidado = (page: Page, nombre: string) => page.getByRole("listitem").getByRole("button", { name: new RegExp(`^${nombre}`) });
const sigue = (page: Page) => page.getByRole("region", { name: "Lo que sigue" });
const opcion = (page: Page, nombre: string | RegExp) => page.getByRole("dialog").getByRole("button", { name: nombre });

test("la hora que se dice de una toma cae en el día más cercano que ya pasó", () => {
  const ahora = new Date("2027-01-02T20:00:00Z"); // 13:00 en Mazatlán
  const toma = (date: string, time: string) => ({ date, time, timeZone: "America/Mazatlan" });
  expect(givenInstant(toma("2027-01-02", "08:00"), "08:20", ahora)).toBe("2027-01-02T15:20:00.000Z");
  // La de la noche, pasada la medianoche; la de medianoche, un poco antes.
  expect(givenInstant(toma("2027-01-01", "22:00"), "00:20", ahora)).toBe("2027-01-02T07:20:00.000Z");
  expect(givenInstant(toma("2027-01-02", "00:00"), "23:40", ahora)).toBe("2027-01-02T06:40:00.000Z");
  // Muy tarde el mismo día sigue siendo ese día, no la noche anterior.
  expect(givenInstant(toma("2027-01-01", "08:00"), "22:00", ahora)).toBe("2027-01-02T05:00:00.000Z");
  // Una hora que aún no llega se conserva: el servidor la rechaza.
  expect(givenInstant(toma("2027-01-02", "12:00"), "18:00", ahora)).toBe("2027-01-03T01:00:00.000Z");
});

test("la Agenda agrupa, filtra, marca, desmarca, omite, corrige y avisa si ya estaba registrada", async ({ page }) => {
  test.slow();
  const correo = correoDePrueba("agenda");
  await crearCuentaConfirmada(page, correo);
  const max = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  const luna = await registrarMascota(page, { nombre: "Luna", especie: "Gato" });

  // Sin cuidados: lo dice y ayuda. «Registrar cuidado» pide qué registrar y luego la mascota.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/agenda");
  await expect(page.getByRole("heading", { level: 1, name: "Agenda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Agenda" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Hoy no tienes cuidados")).toBeVisible();
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText("Su primer cuidado");
  await page.getByRole("main").getByRole("button", { name: "Registrar cuidado" }).click();
  const elegir = page.getByRole("dialog", { name: "¿Qué quieres registrar?" });
  await elegir.getByRole("group", { name: "¿Para qué mascota?" }).getByRole("button", { name: "Luna" }).click();
  await expect(elegir.getByRole("link", { name: /Tratamiento/ })).toHaveAttribute("href", `/mis-mascotas/${luna}/registrar/tratamiento`);
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(elegir).toBeHidden();

  const supabase = await comoPersona(correo);
  await tratamiento(supabase, max, { medication: "Amoxicilina", schedule: "times_per_day", times: ["00:00"] });
  const gotas = await tratamiento(supabase, luna, {
    medication: "Gotas",
    dose_amount: 3,
    dose_unit: "drops",
    schedule: "times_per_day",
    times: ["00:00"],
  });
  await vacuna(supabase, luna, "Triple felina", dentroDe(5));
  await vacuna(supabase, max, "Refuerzo", dentroDe(-2));

  // Atrasados, hoy y la semana, cada uno con su vigencia a la vista.
  await page.reload();
  await expect(page.getByText("1 atrasado y 2 para hoy")).toBeVisible();
  await expect(grupo(page, "Atrasados").getByText("Atrasada 2 días")).toBeVisible();
  // Lo más urgente va arriba y no se repite en la lista.
  await expect(sigue(page)).toContainText("Amoxicilina");
  await expect(sigue(page)).toContainText("Ya es hora");
  await expect(grupo(page, "Hoy").getByRole("listitem")).toHaveCount(1);
  await expect(grupo(page, "Hoy")).toContainText("Gotas");
  await expect(grupo(page, "Hoy").getByText("Ya es hora")).toBeVisible();
  await expect(grupo(page, "Próximos 7 días").getByText("5 días")).toBeVisible();
  await sinViolaciones(page);

  // Marcar con un toque y deshacer desde el aviso.
  const marcar = sigue(page).filter({ hasText: "Amoxicilina" }).getByRole("button", { name: "Marcar como dada" });
  await marcar.click();
  await expect(page.getByText("Amoxicilina · Max: administrada.")).toBeVisible();
  await expect(marcar).toHaveCount(0);
  await expect(sigue(page)).toContainText("Gotas");
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByText("Listo, quedó como estaba.")).toBeVisible();
  await expect(marcar).toBeVisible();

  // Marcar y desmarcar después, desde «Hechos».
  await marcar.click();
  await expect(marcar).toHaveCount(0);
  await estado(page, "Hechos").click();
  await expect(fila(page, "Amoxicilina").getByText(/Administrada a las/)).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Desmarcar: Amoxicilina" }).click();
  await expect(page.getByText("Listo, la toma vuelve a estar pendiente.")).toBeVisible();
  await expect(page.getByText("Aún no marcas nada como hecho")).toBeVisible();
  await page.getByRole("button", { name: "Ver pendientes" }).click();

  // Omitir con motivo, desde las opciones (en el teléfono, una hoja).
  await sigue(page).getByRole("button", { name: /Amoxicilina/ }).click();
  await expect(page.getByRole("dialog", { name: "Amoxicilina" })).toBeVisible();
  await sinViolaciones(page);
  await opcion(page, "Omitir esta toma").click();
  const hoja = page.getByRole("dialog", { name: "Toma de Max" });
  await expect(hoja).toBeVisible();
  await sinViolaciones(page);
  await expect(hoja.getByRole("radio", { name: "No se la di" })).toBeChecked();
  await hoja.getByRole("radio", { name: "Se me olvidó" }).check();
  await hoja.getByRole("button", { name: "Guardar" }).click();
  await expect(hoja).toBeHidden();
  await estado(page, "Hechos").click();
  await expect(fila(page, "Amoxicilina").getByText("Omitida: se me olvidó")).toBeVisible();

  // Corregir: sí la dio. La versión anterior queda guardada.
  await cuidado(page, "Amoxicilina").click();
  await opcion(page, "Corregir").click();
  const corregir = page.getByRole("dialog", { name: "Corregir toma" });
  await corregir.getByRole("radio", { name: "Sí se la di", exact: true }).check();
  await corregir.getByRole("button", { name: "Guardar cambio" }).click();
  await expect(page.getByText("Toma corregida.")).toBeVisible();
  await expect(fila(page, "Amoxicilina").getByText("Administrada a las 0:00")).toBeVisible();
  await estado(page, "Pendientes").click();

  // Ya registrada en otro dispositivo: lo dice y no junta registros en silencio.
  const { data: dosis } = await supabase
    .from("treatment_doses")
    .select("id")
    .eq("treatment_id", gotas)
    .order("scheduled_at")
    .limit(1)
    .single();
  expect((await supabase.rpc("mark_dose", { p_dose_id: dosis!.id, p_status: "given" })).error).toBeNull();
  await sigue(page).filter({ hasText: "Gotas" }).getByRole("button", { name: "Marcar como dada" }).click();
  const ya = page.getByRole("dialog", { name: "Toma de Luna" });
  await expect(ya.getByText("¿Le diste otra aparte de esa?")).toBeVisible();
  await sinViolaciones(page);
  await ya.getByRole("button", { name: "No, dejarla así" }).click();
  await expect(ya).toBeHidden();

  // Filtro por mascota: queda en la dirección y se conserva al recargar.
  await page.getByRole("button", { name: "Luna", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`mascota=${luna}`));
  await expect(fila(page, "Refuerzo")).toHaveCount(0);
  await expect(fila(page, "Triple felina")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Luna", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Todas", exact: true }).click();

  // Por tipo y por texto, sin importar acentos ni mayúsculas.
  // En el teléfono, los tipos y la búsqueda se abren con su botón.
  const vacunas = page.getByRole("button", { name: "Vacunas", exact: true });
  await expect(vacunas).toBeHidden();
  await page.getByRole("button", { name: "Filtrar por tipo" }).click();
  await vacunas.click();
  await expect(fila(page, "Refuerzo")).toBeVisible();
  await expect(fila(page, "Gotas")).toHaveCount(0);
  await page.getByRole("button", { name: "Todos", exact: true }).click();
  // El filtro termina de cambiar antes de seguir: un toque en esos milisegundos se puede perder.
  await expect(page.getByRole("button", { name: "Todos", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Buscar cuidado" }).click();
  await expect(page.getByRole("searchbox", { name: "Buscar cuidado" })).toBeFocused();
  await page.getByRole("searchbox", { name: "Buscar cuidado" }).fill("TRIPLÉ");
  await expect(fila(page, "Triple felina")).toBeVisible();
  await expect(fila(page, "Refuerzo")).toHaveCount(0);
  await page.getByRole("button", { name: "Borrar búsqueda" }).click();

  // La tira de días: mañana tocan las dos tomas, que no se repiten en la lista general.
  const dias = page.getByRole("group", { name: "Elegir un día" });
  const manana = dias.getByRole("button").nth(1);
  // Al entrar, hoy ya lleva el pico.
  const pico = () => dias.locator("> div").evaluate((tira) => getComputedStyle(tira, "::after").opacity);
  expect(await pico()).toBe("1");
  await expect(manana).toHaveAccessibleName(/2 cuidados$/);
  await manana.click();
  await expect(manana).toHaveAttribute("aria-pressed", "true");
  await expect(fila(page, "Gotas")).toBeVisible();
  await expect(fila(page, "Amoxicilina")).toBeVisible();
  await expect(fila(page, "Refuerzo")).toHaveCount(0);
  await sinViolaciones(page);
  await manana.click();
  await expect(fila(page, "Triple felina")).toBeVisible();

  // Una vacuna se marca registrando su aplicación, con el nombre ya escrito.
  await page.setViewportSize({ width: 1280, height: 900 });
  await sinViolaciones(page);
  await expect(sigue(page)).toContainText("Refuerzo");
  await sigue(page).getByRole("link", { name: "Registrar como aplicada" }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${max}/registrar/vacuna\\?`));
  await expect(page.locator('input[value="Refuerzo"]').first()).toBeAttached();
});

test("las opciones de un aviso: leer, posponer, archivar, restaurar, eliminar y terminar el tratamiento", async ({ page }) => {
  const correo = correoDePrueba("avisos");
  await crearCuentaConfirmada(page, correo);
  const max = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  const supabase = await comoPersona(correo);
  const pastilla = await tratamiento(supabase, max, { medication: "Pastilla", schedule: "times_per_day", times: ["00:00"] });
  await vacuna(supabase, max, "Rabia", dentroDe(4));

  // Inicio: lo más urgente arriba, con su botón; en lo demás, al tocar el cuidado salen sus opciones junto a él.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const cuidados = page.getByRole("region", { name: "Después" });
  const rabia = cuidados.getByRole("button", { name: /^Rabia/ });
  await expect(sigue(page)).toContainText("Ya es hora");
  await expect(sigue(page).getByRole("button", { name: /Pastilla/ })).toBeVisible();
  await expect(rabia).toContainText("4 días");
  await rabia.click();
  await expect(page.getByRole("dialog", { name: "Rabia" })).toBeVisible();
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(rabia).toBeFocused();

  // Leído.
  await rabia.click();
  await opcion(page, "Marcar como leído").click();
  await expect(page.getByText("Marcado como leído")).toBeVisible();
  await rabia.click();
  await expect(opcion(page, "Posponer")).toBeVisible();
  await expect(opcion(page, "Marcar como leído")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Pospuesto: cambia el aviso, no la fecha de la vacuna.
  await rabia.click();
  await opcion(page, "Posponer").click();
  await expect(page.getByRole("dialog", { name: "¿Cuándo te avisamos?" })).toBeVisible();
  await opcion(page, /^En 3 días/).click();
  await expect(rabia).toContainText("Pospuesto:");
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(rabia).toContainText("4 días");

  // Marcar lo que sigue: pasa a la toma de mañana y «Deshacer» sigue a la vista.
  await sigue(page).getByRole("button", { name: "Marcar como dada" }).click();
  await expect(sigue(page)).toContainText("Mañana");
  // Un aviso a la vez: el de «Después» ya no queda encima del «Deshacer» de «Lo que sigue».
  await expect(page.locator("[data-toast]")).toHaveCount(1);
  await page.getByRole("button", { name: "Deshacer" }).click({ timeout: 2_000 });
  await expect(sigue(page)).toContainText("Ya es hora");

  // Archivado: sale de Inicio y se restaura en la Agenda.
  await rabia.click();
  await opcion(page, "Archivar").click();
  await expect(rabia).toHaveCount(0);
  // Era el último de la lista: el aviso para deshacer no se va con ella.
  await expect(cuidados).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Deshacer" })).toBeVisible();
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Agenda" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/agenda$/);
  await estado(page, "Archivados").click();
  await cuidado(page, "Rabia").click();
  await opcion(page, "Restaurar").click();
  await expect(page.getByText("De vuelta en pendientes")).toBeVisible();
  await estado(page, "Pendientes").click();
  await expect(fila(page, "Rabia")).toBeVisible();

  // Eliminado: se quita el aviso, no la vacuna.
  await cuidado(page, "Rabia").click();
  await opcion(page, "Eliminar").click();
  await expect(page.getByRole("dialog", { name: "¿Eliminar «Rabia»?" })).toBeVisible();
  await sinViolaciones(page);
  await opcion(page, "Eliminar recordatorio").click();
  await expect(fila(page, "Rabia")).toHaveCount(0);
  await page.reload();
  await expect(sigue(page)).toContainText("Pastilla");
  await expect(fila(page, "Rabia")).toHaveCount(0);
  const { count } = await supabase.from("health_records").select("id", { count: "exact", head: true }).eq("animal_id", max);
  expect(count).toBe(1);

  // De un tratamiento se puede terminar todo; el historial se conserva.
  await sigue(page).getByRole("button", { name: /Pastilla/ }).click();
  await opcion(page, "Eliminar").click();
  await opcion(page, "Terminar el tratamiento").click();
  await expect(page.getByText("Pastilla: tratamiento terminado.")).toBeVisible();
  await expect(sigue(page)).toContainText("Todo al día");
  const { data } = await supabase.from("treatments").select("status").eq("id", pastilla).single();
  expect(data!.status).not.toBe("active");
});
