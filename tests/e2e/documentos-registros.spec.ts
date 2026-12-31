import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { parte, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Documentos relacionados con un registro o tratamiento (hito 4, PR C) contra
 * Supabase LOCAL. Crean cuentas con correo, así que corren solo en escritorio.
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
  const vacuna = async (animal: string, nombre: string, fecha: string) => {
    const { data, error: problema } = await supabase.rpc("record_health", {
      p_animal_id: animal,
      p_kind: "vaccine",
      p_occurred_on: fecha,
      p_occurred_precision: "day",
      p_details: { vaccine_name: nombre },
    });
    expect(problema).toBeNull();
    return data as string;
  };
  return { supabase, vacuna };
}

async function elegirFoto(page: Page, boton = /Elegir fotos/) {
  const buffer = await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#e8e2d4" } })
    .jpeg()
    .toBuffer();
  const selector = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: boton }).click();
  await (await selector).setFiles([{ name: "hoja.jpg", mimeType: "image/jpeg", buffer }]);
}

const campoRegistro = (page: Page) => page.getByRole("combobox", { name: /¿De qué registro es\?/ });

test("adjuntar desde una vacuna, cambiar de registro y eliminar sin perderlo", async ({ page }) => {
  const correo = correoDePrueba("adjuntos");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  const { supabase, vacuna } = await comoPersona(correo);
  const rabia = await vacuna(id, "Rabia", "2026-03-12");
  await vacuna(id, "Múltiple", "2026-02-03");
  const { data: tratamiento, error } = await supabase.rpc("create_treatment", {
    p_animal_id: id,
    p_input: {
      medication: "Amoxicilina 250 mg",
      dose_amount: 1,
      dose_unit: "tablet",
      schedule: "interval",
      interval_hours: 12,
      first_time: "08:00",
      starts_on: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
      duration_days: 3,
      time_zone: "America/Mazatlan",
    },
  });
  expect(error).toBeNull();

  // Desde la vacuna: el formulario llega con ella elegida y al guardar se regresa a su detalle.
  await page.goto(`/mis-mascotas/${id}/registros/${rabia}`);
  await expect(page.getByRole("button", { name: "Adjuntar", exact: true })).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Adjuntar", exact: true }).click();
  await elegirFoto(page);
  await expect(page).toHaveURL(new RegExp(`/documentos/nuevo\\?registro=${rabia}$`));
  await expect(campoRegistro(page)).toHaveText(/Rabia · 12 mar 2026/);
  await parte(page, "¿Qué es?");
  await expect(page.getByRole("radio", { name: "Cartilla" })).toHaveCount(0);
  await page.getByRole("button", { name: "Ponerle nombre" }).click();
  await page.getByLabel(/^Nombre/).fill("Certificado de rabia");
  // Guardar se activa al terminar de preparar la hoja: antes de eso, su color aún está cambiando.
  await expect(page.getByRole("button", { name: "Guardar documento" })).toBeEnabled();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar documento" }).click();
  await expect(page).toHaveURL(new RegExp(`/registros/${rabia}\\?documento=`));
  await expect(page.locator("[data-toast]").filter({ hasText: "Documento guardado." })).toBeVisible();
  await expect(page.getByRole("button", { name: /Certificado de rabia/ })).toBeVisible();
  await sinViolaciones(page);

  // El Historial lo señala solo en esa vacuna, y la lista de documentos dice de cuál es.
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByRole("link", { name: /Rabia.*Con documento/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Múltiple/ })).not.toContainText("Con documento");
  await page.getByRole("tab", { name: "Documentos" }).click();
  const tarjeta = page.getByRole("button", { name: /Certificado de rabia/ });
  await expect(tarjeta).toContainText("Vacuna: Rabia");
  await sinViolaciones(page);

  // Editar: pasa al tratamiento.
  await tarjeta.click();
  await page.getByRole("dialog", { name: "Certificado de rabia" }).getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("tabpanel", { name: "Documentos" }).getByRole("link", { name: "Editar datos" }).click();
  await expect(campoRegistro(page)).toHaveText(/Rabia/);
  await campoRegistro(page).click();
  await page.getByRole("option", { name: /Amoxicilina 250 mg/ }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(tarjeta).toContainText("Tratamiento: Amoxicilina 250 mg");

  // En el detalle del tratamiento se ve y se elimina; el tratamiento se queda.
  await page.goto(`/mis-mascotas/${id}/tratamientos/${tratamiento}`);
  await sinViolaciones(page);
  await page.getByRole("button", { name: /Certificado de rabia/ }).click();
  await page.getByRole("dialog", { name: "Certificado de rabia" }).getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("button", { name: "Eliminar" }).click();
  const ventana = page.getByRole("dialog", { name: "¿Eliminar este documento?" });
  await expect(ventana).toContainText("El registro «Tratamiento: Amoxicilina 250 mg» se queda.");
  await ventana.getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByRole("button", { name: /Certificado de rabia/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Adjuntar", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Amoxicilina 250 mg" })).toBeVisible();
});

test("lo anulado o de otra mascota no se puede elegir", async ({ page }) => {
  const correo = correoDePrueba("adjuntos-ajenos");
  await crearCuentaConfirmada(page, correo);
  const max = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  const luna = await registrarMascota(page, { nombre: "Luna", especie: "Gato" });
  const { supabase, vacuna } = await comoPersona(correo);
  const deLuna = await vacuna(luna, "Triple", "2026-05-01");
  const anulada = await vacuna(max, "Parvovirus", "2026-05-02");
  await vacuna(max, "Rabia", "2026-05-03");
  const { error } = await supabase.rpc("void_health", { p_record_id: anulada, p_reason: "wrong_animal" });
  expect(error).toBeNull();

  // Un enlace con el registro de otra mascota se ignora.
  await page.goto(`/mis-mascotas/${max}/documentos/nuevo?registro=${deLuna}`);
  await elegirFoto(page, /Arrastra aquí/);
  await page.getByRole("button", { name: "Decir de qué registro es" }).click();
  await expect(campoRegistro(page)).toHaveText(/^(Ninguno|Elegir)$/);
  await campoRegistro(page).click();
  await expect(page.getByRole("option", { name: /Rabia/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /Triple|Parvovirus/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Desde la anulada ya no se adjunta nada nuevo.
  await page.goto(`/mis-mascotas/${max}/registros/${anulada}`);
  await expect(page.getByRole("heading", { level: 1, name: /Parvovirus$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Adjuntar", exact: true })).toHaveCount(0);
});
