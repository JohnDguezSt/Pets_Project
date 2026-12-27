import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { elegirFecha, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Consultas con el veterinario (hito 6, paso 4) contra Supabase LOCAL. Crean
 * cuentas con correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

const ZONA = "America/Mazatlan";
test.use({ timezoneId: ZONA });

const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
const dentroDe = (dias: number) => new Date(Date.parse(hoy()) + dias * 86_400_000).toISOString().slice(0, 10);

async function comoPersona(correo: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  expect((await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA })).error).toBeNull();
  return supabase;
}

const aviso = (page: Page, texto: string) => page.locator("[aria-live]").filter({ hasText: texto }).filter({ visible: true });
const bloque = (page: Page, nombre: string) => page.getByRole("region", { name: nombre }).filter({ visible: true });

test("de la cita a la consulta: contarla, unirle lo que salió, corregirla y anularla", async ({ page, browser }, info) => {
  test.slow();
  const correo = correoDePrueba("consultas");
  await crearCuentaConfirmada(page, correo);
  const thor = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  const supabase = await comoPersona(correo);
  const { data: cita, error } = await supabase.rpc("schedule_appointment", {
    p_animal_id: thor,
    p_input: {
      reason: "sick",
      detail: "Se rasca el oído",
      scheduled_on: hoy(),
      time_zone: ZONA,
      veterinarian: "Dra. Elena Prueba",
      questions: ["¿Puede bañarse?", "¿Cuánto debe comer?"],
    },
  });
  expect(error).toBeNull();

  // «Ya fuimos» abre «¿Cómo les fue?», con su veterinario y sus preguntas.
  await page.goto(`/mis-mascotas/${thor}/citas/${cita}`);
  await page.getByRole("button", { name: "Ya fuimos" }).click();
  const ventana = page.getByRole("dialog", { name: "¿Cómo les fue?" });
  await expect(ventana.getByRole("combobox", { name: /¿Quién los atendió\?/ })).toHaveValue("Dra. Elena Prueba");
  await ventana.getByLabel(/^¿Qué te indicó\?/).fill("Limpiar el oído.\nVolver en 10 días.");
  await ventana.getByLabel(/^¿Cuánto pesó\?/).fill("mucho");
  await ventana.getByRole("textbox", { name: "¿Puede bañarse?" }).fill("Sí, sin mojarle el oído.");
  await ventana.getByRole("button", { name: "Guardar consulta" }).click();
  await expect(ventana.getByText("Escribe el peso con números")).toBeVisible();
  // El error no borra lo escrito.
  await expect(ventana.getByLabel(/^¿Qué te indicó\?/)).toHaveValue("Limpiar el oído.\nVolver en 10 días.");
  await sinViolaciones(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("como-les-fue.png") });
  await ventana.getByLabel(/^¿Cuánto pesó\?/).fill("31.4");
  await ventana.getByRole("button", { name: "Guardar consulta" }).click();

  await expect(page).toHaveURL(/\/consultas\/[0-9a-f-]{36}/);
  const consulta = new URL(page.url()).pathname;
  await expect(aviso(page, "Consulta guardada en su historial")).toBeVisible();
  await expect(page.getByText("Se siente mal. Se rasca el oído")).toBeVisible();
  await expect(bloque(page, "Lo que te indicó")).toContainText("Volver en 10 días.");
  await expect(bloque(page, "Tus preguntas")).toContainText("Sí, sin mojarle el oído.");
  await expect(bloque(page, "Tus preguntas")).toContainText("Sin respuesta");
  await expect(bloque(page, "De esta consulta").getByRole("link", { name: /31\.4 kg/ })).toBeVisible();
  await sinViolaciones(page);

  // Una vacuna desde la consulta trae su día y quién la puso, y regresa aquí.
  await page.getByRole("link", { name: "Vacuna aplicada" }).click();
  await expect(page.locator('input[name="date_day"]')).toHaveValue(hoy());
  await expect(page.getByRole("combobox", { name: /Clínica o veterinario/ })).toHaveValue("Dra. Elena Prueba");
  await page.getByRole("combobox", { name: /vacuna/i }).first().fill("Rabia");
  await page.getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(page).toHaveURL(new RegExp(consulta));
  await expect(bloque(page, "De esta consulta").getByRole("link", { name: /Rabia/ })).toBeVisible();

  // La próxima cita también queda unida, con el mismo veterinario.
  await page.getByRole("link", { name: "Próxima cita" }).filter({ visible: true }).click();
  await expect(page.getByRole("radio", { name: "Seguimiento" })).toBeChecked();
  await expect(page.getByRole("combobox", { name: /¿Con quién\?/ })).toHaveValue("Dra. Elena Prueba");
  await elegirFecha(page, "¿Qué día?", dentroDe(10));
  await page.getByRole("button", { name: "Agendar cita" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/citas\//);
  await page.goto(consulta);
  await expect(bloque(page, "De esta consulta").getByRole("link", { name: /Próxima cita/ })).toBeVisible();

  // Un tratamiento, y un documento con la consulta ya elegida.
  await expect(page.getByRole("link", { name: "Tratamiento", exact: true }).filter({ visible: true })).toHaveAttribute("href", /tratamiento\?consulta=/);
  await page.getByRole("link", { name: "Receta o estudio" }).click();
  await expect(page.getByText("Consulta: Se rasca el oído").or(page.getByRole("combobox", { name: /registro/ })).first()).toBeVisible();
  await page.goto(consulta);
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath("consulta.png"), fullPage: true });

  // Corregirla conserva lo anterior; sin peso, se quita de la gráfica.
  await page.getByRole("button", { name: "Corregir", exact: true }).click();
  const corregir = page.getByRole("dialog", { name: "Corregir consulta" });
  await expect(corregir.getByLabel(/^¿Cuánto pesó\?/)).toHaveValue("31.4");
  await corregir.getByLabel(/^¿Cuánto pesó\?/).fill("");
  await corregir.getByRole("textbox", { name: "¿Cuánto debe comer?" }).fill("Dos tazas");
  await corregir.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(corregir).toBeHidden();
  await expect(bloque(page, "Tus preguntas")).toContainText("Dos tazas");
  await expect(page.getByRole("link", { name: /31\.4 kg/ }).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText("Ver versión anterior")).toBeVisible();

  // En el historial, con su filtro; la cita ya no está pendiente.
  await page.goto(`/mis-mascotas/${thor}?vista=salud`);
  await page.getByRole("radio", { name: "Consultas" }).or(page.getByRole("button", { name: "Consultas" })).first().click();
  await expect(page.getByRole("link", { name: /Consulta.*Se rasca el oído/ }).filter({ visible: true })).toHaveAttribute("href", consulta);
  await page.goto(`/mis-mascotas/${thor}/citas/${cita}`);
  await expect(page.getByRole("link", { name: "Ver la consulta" })).toHaveAttribute("href", consulta);
  await page.goto(`/mis-mascotas/${thor}/registros/${consulta.split("/").at(-1)}`);
  await expect(page).toHaveURL(new RegExp(consulta));

  // Otra cuenta no la ve.
  const otra = await browser.newPage();
  await crearCuentaConfirmada(otra, correoDePrueba("ajena"));
  await otra.goto(consulta);
  await expect(otra.getByText("Lo que te indicó")).toHaveCount(0);
  await otra.close();

  // Anularla: queda tachada, y lo que salió de ella se conserva.
  await page.getByRole("button", { name: "Anular", exact: true }).click();
  const anular = page.getByRole("dialog", { name: "¿Anular esta consulta?" });
  await anular.getByRole("radio", { name: "Está repetida" }).check();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("anular.png") });
  await anular.getByRole("button", { name: "Anular registro" }).click();
  await expect(page.getByText("Consulta anulada")).toBeVisible();
  await expect(page.getByRole("button", { name: "Corregir", exact: true })).toHaveCount(0);
  await expect(bloque(page, "De esta consulta").getByRole("link", { name: /Rabia/ })).toBeVisible();
  await sinViolaciones(page);
});

test("en el teléfono: un día que ya pasó se registra como consulta", async ({ page }, info) => {
  test.slow();
  await page.setViewportSize(TELEFONO);
  await crearCuentaConfirmada(page, correoDePrueba("consulta-directa"));
  const michi = await registrarMascota(page, { nombre: "Michi", especie: "Gato" });
  await page.goto(`/mis-mascotas/${michi}/registrar/cita`);
  await page.getByRole("radio", { name: "Revisión general" }).check();
  await elegirFecha(page, "¿Qué día?", dentroDe(-3));
  await expect(page.getByText("Esa fecha ya pasó.")).toBeVisible();
  await expect(page.getByText("Preguntas para el veterinario")).toHaveCount(0);
  await page.getByRole("button", { name: "Seguir" }).click();
  const ventana = page.getByRole("dialog", { name: "¿Cómo les fue?" });
  await expect(ventana.getByText("Tus preguntas")).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("como-les-fue-celular.png") });
  await ventana.getByRole("button", { name: "Guardar consulta" }).click();
  await expect(page).toHaveURL(/\/consultas\//);
  await expect(page.getByText("No anotaste indicaciones.")).toBeVisible();
  await expect(page.getByText("No llevabas preguntas esta vez.")).toBeVisible();
  await sinViolaciones(page);
  await expect(aviso(page, "Consulta guardada")).toHaveCount(0, { timeout: 10_000 });
  await page.screenshot({ path: info.outputPath("consulta-celular.png"), fullPage: true });
  await page.getByRole("button", { name: "Agregarlas" }).click();
  await page.getByRole("dialog", { name: "Corregir consulta" }).getByLabel(/^¿Qué te indicó\?/).fill("Todo bien");
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(bloque(page, "Lo que te indicó")).toContainText("Todo bien");
});
