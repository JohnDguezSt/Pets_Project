import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { proximaFecha, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Consultar el expediente (hito 2, PR C; maqueta sección 14): Resumen,
 * Historial, detalle, corregir, anular y gráfica de peso, contra Supabase
 * LOCAL. Crean cuentas con correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

async function comoPersona(correo: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA });
  expect(error).toBeNull();
  return supabase;
}

async function registrar(
  supabase: SupabaseClient,
  animal: string,
  kind: "vaccine" | "weight" | "note",
  fecha: string,
  extra: { note?: string; details?: Record<string, unknown>; precision?: "day" | "month" | "year" } = {},
) {
  const { data, error } = await supabase.rpc("record_health", {
    p_animal_id: animal,
    p_kind: kind,
    p_occurred_on: fecha,
    p_occurred_precision: extra.precision ?? "day",
    p_note: extra.note,
    p_details: extra.details ?? {},
  });
  expect(error).toBeNull();
  return data as string;
}

test("resumen, historial, detalle, corregir y anular", async ({ page }) => {
  const correo = correoDePrueba("consulta");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Max", especie: "Perro" });

  // Sin registros: el Resumen no inventa datos; invita a registrar lo que falta (sección 17).
  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("link", { name: /Sus vacunas.*Agregar/ })).toHaveAttribute("href", `/mis-mascotas/${id}/registrar/vacuna`);
  await expect(page.getByRole("link", { name: /Su peso.*Agregar/ })).toHaveAttribute("href", `/mis-mascotas/${id}/registrar/peso`);
  await expect(page.getByRole("tablist", { name: "Secciones del perfil" })).toBeVisible();

  const supabase = await comoPersona(correo);
  await registrar(supabase, id, "vaccine", "2024-01-01", { precision: "year", details: { vaccine_name: "Múltiple" } });
  const rabia = await registrar(supabase, id, "vaccine", "2026-03-12", {
    details: { vaccine_name: "Rabia", next_due_on: "2027-03-12", administered_by: "Clínica Patitas" },
  });
  const parvo = await registrar(supabase, id, "vaccine", "2026-10-03", { details: { vaccine_name: "Parvovirus" } });
  await registrar(supabase, id, "weight", "2026-06-10", { details: { value: 22.8, unit: "kg", method: "estimate" } });
  const peso = await registrar(supabase, id, "weight", "2026-10-05", { details: { value: 24, unit: "kg", method: "vet" } });
  await registrar(supabase, id, "weight", "2026-12-02", { details: { value: 24.5, unit: "kg", method: "scale" } });
  await registrar(supabase, id, "note", "2026-11-15", { note: "Le cortaron las uñas y se portó muy bien." });

  // Resumen: lo que sigue, última vacuna, último peso y última nota.
  await page.reload();
  const resumen = page.getByRole("tabpanel", { name: "Resumen" });
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText("Rabia");
  await expect(resumen.getByRole("link", { name: /Última vacuna.*Parvovirus/ })).toBeVisible();
  await expect(resumen.getByRole("link", { name: /Último peso.*24\.5 kg.*Ver gráfica/ })).toBeVisible();
  await expect(resumen.getByRole("link", { name: /Última nota.*uñas/ })).toBeVisible();
  await sinViolaciones(page);

  // Salud, con el Historial: en el mismo perfil (sin cambiar de página), por mes y con filtros.
  const url = page.url();
  await page.getByRole("tab", { name: "Salud" }).click();
  await expect(page.getByRole("tab", { name: "Salud" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { level: 1, name: "Max" })).toBeVisible();
  expect(page.url().split("?")[0]).toBe(url.split("?")[0]);
  await expect(page.getByRole("heading", { level: 4, name: "Diciembre de 2026" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 4, name: "2024" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Múltiple.*En 2024 · fecha aproximada/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Rabia.*Próxima: 12 mar 2027/ })).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Peso", exact: true }).click();
  await expect(page.getByRole("button", { name: "Peso", exact: true })).toHaveAttribute("aria-pressed", "true");
  const panel = page.getByRole("tabpanel", { name: "Salud" });
  await expect(panel.getByRole("link", { name: /Rabia/ })).toHaveCount(0);
  await expect(panel.getByRole("link", { name: /24\.5 kg/ })).toBeVisible();
  // Con el teclado: flechas entre pestañas.
  await page.getByRole("tab", { name: "Salud" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Fotos" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByRole("tab", { name: "Resumen" })).toBeFocused();
  await expect(page.getByRole("tabpanel", { name: "Resumen" })).toBeVisible();

  // Detalle y corrección: la versión anterior queda guardada.
  await page.goto(`/mis-mascotas/${id}/registros/${peso}`);
  await expect(page.getByRole("heading", { level: 1, name: /24 kg$/ })).toBeVisible();
  await sinViolaciones(page);
  const origen = page.getByRole("button", { name: /De dónde viene/ }).filter({ visible: true });
  await origen.click();
  await expect(page.getByText(/^Lo registraste tú el .*Sin correcciones/).filter({ visible: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Corregir" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Corregir 24 kg" })).toBeVisible();
  const valor = page.getByRole("textbox", { name: "Peso", exact: true });
  await expect(valor).toHaveValue("24");
  await valor.fill("24.1");
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(page.locator("[data-toast]")).toHaveText(/Corrección guardada/);
  await expect(page.getByRole("heading", { level: 1, name: /24\.1 kg$/ })).toBeVisible();
  await origen.click();
  await expect(page.getByText(/Corregido 1 vez/).filter({ visible: true })).toBeVisible();
  await page.getByText("Ver versión anterior").click();
  await expect(page.getByText(/Versión 1 · reemplazada el/)).toBeVisible();
  await expect(page.getByText("24 kg", { exact: true })).toBeVisible();

  // Anular: pide motivo, sale del Resumen y queda en el Historial.
  await page.goto(`/mis-mascotas/${id}/registros/${parvo}`);
  await page.getByRole("button", { name: "Anular" }).click();
  const dialogo = page.getByRole("dialog", { name: "¿Anular esta vacuna?" });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("button", { name: "Anular registro" }).click();
  await expect(dialogo.getByText("Elige un motivo.").first()).toBeVisible();
  await dialogo.getByRole("radio", { name: "Era de otra mascota" }).check();
  await sinViolaciones(page);
  await dialogo.getByRole("button", { name: "Anular registro" }).click();
  await expect(page.getByRole("status")).toHaveText(/Registro anulado/);
  await expect(page.getByText(/Era de otra mascota\. Anulado el/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Corregir" })).toHaveCount(0);

  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("link", { name: /Última vacuna.*Rabia/ })).toBeVisible();
  // «Volver» desde un registro abre el perfil en el Historial.
  await page.goto(`/mis-mascotas/${id}/registros/${parvo}`);
  await page.getByRole("link", { name: "Volver al historial" }).click();
  await expect(page.getByRole("tab", { name: "Salud" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Vacunas" }).click();
  await expect(page.getByRole("link", { name: /Parvovirus.*era de otra mascota.*Anulado/ })).toBeVisible();

  // Un registro anulado ya no se puede corregir, ni con el enlace.
  await page.goto(`/mis-mascotas/${id}/registros/${parvo}/corregir`);
  await expect(page.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();

  // Gráfica de peso: 3 pesos o más, con tabla.
  await page.goto(`/mis-mascotas/${id}/peso`);
  await expect(page.getByRole("img", { name: /Peso de Max de 10 jun 2026 a 2 dic 2026/ })).toBeVisible();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(4);
  await expect(page.getByRole("cell", { name: "~22.8 kg" })).toBeVisible();
  await sinViolaciones(page);

  // La vacuna con próxima fecha sigue en su detalle.
  await page.goto(`/mis-mascotas/${id}/registros/${rabia}`);
  await expect(page.getByText("12 mar 2027")).toBeVisible();
});

test("corregir: la vacuna llega con lo guardado y valida igual que al registrar", async ({ page }) => {
  const correo = correoDePrueba("consulta-corregir");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Kira", especie: "Gato" });
  const supabase = await comoPersona(correo);
  const vacuna = await registrar(supabase, id, "vaccine", "2026-05-02", {
    details: { vaccine_name: "Triple felina", next_due_on: "2027-05-02" },
  });

  await page.goto(`/mis-mascotas/${id}/registros/${vacuna}/corregir`);
  await expect(page.getByRole("button", { name: "Triple felina", exact: true })).toHaveAttribute("aria-pressed", "true");
  await proximaFecha(page, "2026-05-01");
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(page.getByRole("combobox", { name: /^Próxima fecha/ })).toHaveAccessibleDescription(/posterior a la aplicación/);
});

test("otra cuenta no ve el peso ni el detalle, aunque tenga el enlace", async ({ browser }) => {
  const contextoA = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const a = await contextoA.newPage();
  const correoA = correoDePrueba("consulta-a");
  await crearCuentaConfirmada(a, correoA);
  const id = await registrarMascota(a, { nombre: "Privada", especie: "Pez" });
  const registro = await registrar(await comoPersona(correoA), id, "note", "2026-12-01", { note: "Solo mía" });

  const contextoB = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const b = await contextoB.newPage();
  const correoB = correoDePrueba("consulta-b");
  await crearCuentaConfirmada(b, correoB);

  for (const ruta of ["peso", `registros/${registro}`, `registros/${registro}/corregir`]) {
    await b.goto(`/mis-mascotas/${id}/${ruta}`);
    await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
  }
  await expect(b.getByText("Solo mía")).toHaveCount(0);

  const supabase = await comoPersona(correoB);
  const { error } = await supabase.rpc("void_health", { p_record_id: registro, p_reason: "mistake" });
  expect(error?.code).toBe("42501");

  await contextoA.close();
  await contextoB.close();
});

test("Inicio: lo que sigue y lo de después, con las vacunas indicadas, de todas las mascotas", async ({ page }) => {
  const correo = correoDePrueba("consulta-inicio");
  await crearCuentaConfirmada(page, correo);
  const max = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  const luna = await registrarMascota(page, { nombre: "Luna", especie: "Gato" });

  await page.goto("/");
  const tarjeta = page.getByRole("region", { name: "Lo que sigue" });
  await expect(tarjeta.getByRole("heading", { name: "Su primer cuidado" })).toBeVisible();
  await tarjeta.getByRole("button", { name: "Registrar cuidado" }).click();
  // En escritorio la ventana queda al centro de la pantalla (en móvil sube desde abajo).
  const hoja = page.getByRole("dialog", { name: /¿Para qué mascota\?|¿Qué quieres registrar\?/ });
  await expect(hoja).toBeVisible();
  await expect
    .poll(async () => {
      const caja = (await hoja.boundingBox())!;
      const alto = page.viewportSize()!.height;
      return Math.abs(caja.y - (alto - caja.y - caja.height));
    })
    .toBeLessThan(4);
  await page.keyboard.press("Escape");
  await expect(hoja).toBeHidden();

  const supabase = await comoPersona(correo);
  await registrar(supabase, max, "vaccine", "2026-03-12", { details: { vaccine_name: "Rabia", next_due_on: "2099-03-12" } });
  await registrar(supabase, luna, "vaccine", "2026-01-08", { details: { vaccine_name: "Triple felina", next_due_on: "2098-01-08" } });
  // Una dosis nueva sin próxima fecha reemplaza la indicación anterior de la misma vacuna.
  await registrar(supabase, luna, "vaccine", "2025-01-08", { details: { vaccine_name: "Leucemia felina", next_due_on: "2097-01-08" } });
  await registrar(supabase, luna, "vaccine", "2026-02-01", { details: { vaccine_name: "leucemia felina" } });
  // Lo anulado no cuenta.
  const anulada = await registrar(supabase, max, "vaccine", "2026-04-01", { details: { vaccine_name: "Bordetella", next_due_on: "2096-04-01" } });
  expect((await supabase.rpc("void_health", { p_record_id: anulada, p_reason: "mistake" })).error).toBeNull();

  await page.reload();
  await expect(tarjeta.getByRole("heading", { name: "Lo que sigue" })).toBeVisible();
  await expect(tarjeta.getByRole("button", { name: /Vacuna de Luna.*En \d+ años/ })).toBeVisible();
  // Para qué sirve no está a la vista: sale al tocar el nombre o su icono, sin abrir las opciones.
  const explica = tarjeta.getByRole("button", { name: "Triple felina: para qué sirve" });
  const globo = page.getByText(/^Protege contra/).filter({ visible: true });
  const opciones = page.getByRole("dialog").filter({ visible: true });
  await expect(globo).toHaveCount(0);
  await explica.getByText("Triple felina").click();
  await expect(globo).toHaveCount(1);
  await expect(opciones).toHaveCount(0);
  await sinViolaciones(page);
  await tarjeta.getByRole("heading", { name: "Lo que sigue" }).click();
  await expect(globo).toHaveCount(0);
  await explica.locator("svg").click();
  await expect(globo).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(globo).toHaveCount(0);
  await expect(explica).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(globo).toHaveCount(1);
  await page.mouse.wheel(0, 200);
  await expect(globo).toHaveCount(0);
  // En las opciones, Escape cierra primero el globo y luego la ventana.
  await tarjeta.getByRole("button", { name: /Vacuna de Luna/ }).click();
  await opciones.getByRole("button", { name: "Triple felina: para qué sirve" }).click();
  await expect(globo).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(globo).toHaveCount(0);
  await expect(opciones).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(opciones).toHaveCount(0);
  const cuidados = page.getByRole("region", { name: "Después" }).getByRole("listitem").getByRole("button");
  await expect(cuidados).toHaveCount(1);
  await expect(cuidados).toHaveAccessibleName(/Rabia.*Vacuna · Max · 12 mar 2099/);
  await sinViolaciones(page);
  await cuidados.click();
  await page.getByRole("dialog", { name: "Rabia" }).getByRole("link", { name: "Ver el registro" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Rabia$/ })).toBeVisible();
});
