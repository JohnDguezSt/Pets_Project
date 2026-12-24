import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { elegir, elegirFecha, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Registrar vacuna, peso y nota (hito 2, maqueta sección 14) contra Supabase
 * LOCAL. Crean cuentas con correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

/** Cliente con la sesión de la persona, para comprobar lo guardado. */
async function comoPersona(correo: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA });
  expect(error).toBeNull();
  return supabase;
}

/** En escritorio se registra en una ventana (ventana-registros.spec.ts); aquí, las pantallas del teléfono. */
const TELEFONO = { width: 390, height: 844 };

/** Abre la hoja «¿Qué quieres registrar?» y elige un tipo. */
async function abrirRegistro(page: Page, tipo: "Vacuna" | "Peso" | "Nota") {
  await page.getByRole("button", { name: "Registrar", exact: true }).click();
  const hoja = page.getByRole("dialog", { name: "¿Qué quieres registrar?" });
  await expect(hoja).toBeVisible();
  await hoja.getByRole("link", { name: new RegExp(`^${tipo}`) }).click();
}

test("registrar: vacuna con próxima fecha, peso y nota quedan en el expediente", async ({ page }) => {
  const correo = correoDePrueba("expediente");
  await crearCuentaConfirmada(page, correo);
  const maxId = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  await page.setViewportSize(TELEFONO);
  await page.goto(`/mis-mascotas/${maxId}`);

  // La hoja: Tratamiento y Documento también se pueden registrar.
  await page.getByRole("button", { name: "Registrar", exact: true }).click();
  const hoja = page.getByRole("dialog", { name: "¿Qué quieres registrar?" });
  await expect(hoja.getByRole("link", { name: /Tratamiento/ })).toBeVisible();
  await expect(hoja.getByRole("link", { name: /Documento/ })).toBeVisible();
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(hoja).toBeHidden();

  // Vacuna: nombre con sugerencia, fecha exacta y próxima fecha indicada.
  await abrirRegistro(page, "Vacuna");
  await expect(page.getByRole("heading", { level: 1, name: "Vacuna de Max" })).toBeVisible();
  const nombre = page.getByRole("combobox", { name: "Vacuna" });
  await nombre.fill("rab");
  await page.getByRole("option", { name: "Rabia", exact: true }).click();
  await expect(nombre).toHaveValue("Rabia");
  await elegirFecha(page, "Fecha de aplicación", "2026-03-12");
  await page.getByLabel("Mi veterinario indicó la próxima fecha").check();
  await elegirFecha(page, "Próxima fecha", "2027-03-12");
  await page.getByLabel(/Clínica o veterinario/).fill("Clínica Patitas");
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}\?aviso=vacuna$/);
  await expect(page.getByRole("status")).toHaveText(/Vacuna guardada\./);

  // Peso: hoy por defecto, en libras y aproximado.
  await abrirRegistro(page, "Peso");
  await page.getByLabel("Peso", { exact: true }).fill("10,5");
  await page.getByRole("radio", { name: "lb", exact: true }).check();
  await page.getByRole("radio", { name: "Aproximado" }).check();
  await page.getByRole("button", { name: "Guardar peso" }).click();
  await expect(page.getByRole("status")).toHaveText(/Peso guardado\./);

  // Nota con solo mes y año.
  await abrirRegistro(page, "Nota");
  await page.getByLabel("¿Qué quieres anotar?").fill("Le cortaron las uñas.\nSe portó muy bien.");
  await elegir(page, "¿De cuándo es?", "El mes y el año");
  await elegir(page, "Mes", "Noviembre");
  await page.getByLabel("Año", { exact: true }).fill("2026");
  await page.getByRole("button", { name: "Guardar nota" }).click();
  await expect(page.getByRole("status")).toHaveText(/Nota guardada\./);

  const supabase = await comoPersona(correo);
  const { data, error } = await supabase
    .from("health_records")
    .select("kind, occurred_on, occurred_precision, note, vaccine:health_record_vaccines(vaccine_name, next_due_on, administered_by), weight:health_record_weights(value, unit, method)")
    .eq("animal_id", maxId)
    .order("kind");
  expect(error).toBeNull();
  expect(data).toEqual([
    {
      kind: "vaccine",
      occurred_on: "2026-03-12",
      occurred_precision: "day",
      note: null,
      vaccine: { vaccine_name: "Rabia", next_due_on: "2027-03-12", administered_by: "Clínica Patitas" },
      weight: null,
    },
    {
      kind: "weight",
      occurred_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      occurred_precision: "day",
      note: null,
      vaccine: null,
      weight: { value: 10.5, unit: "lb", method: "estimate" },
    },
    {
      kind: "note",
      occurred_on: "2026-11-01",
      occurred_precision: "month",
      note: "Le cortaron las uñas.\nSe portó muy bien.",
      vaccine: null,
      weight: null,
    },
  ]);
});

test("registrar: los errores se marcan en su campo y conservan lo escrito", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("expediente-errores"));
  const id = await registrarMascota(page, { nombre: "Kira", especie: "Gato" });

  await page.goto(`/mis-mascotas/${id}/registrar/vacuna`);
  await page.getByLabel("Mi veterinario indicó la próxima fecha").check();
  await page.getByRole("button", { name: "Guardar vacuna" }).click();
  const nombre = page.getByRole("combobox", { name: "Vacuna" });
  await expect(nombre).toBeFocused();
  await expect(nombre).toHaveAccessibleDescription(/Escribe el nombre de la vacuna\./);
  await expect(page.getByLabel("Fecha de aplicación")).toHaveAccessibleDescription(/Escribe la fecha\./);
  await expect(page.getByRole("combobox", { name: "Próxima fecha" })).toHaveAccessibleDescription(/desmarca la casilla/);
  await sinViolaciones(page);

  await page.goto(`/mis-mascotas/${id}/registrar/peso`);
  await page.getByLabel("Peso", { exact: true }).fill("5000");
  await page.getByRole("button", { name: "Guardar peso" }).click();
  await expect(page.getByLabel("Peso", { exact: true })).toHaveAccessibleDescription(/razonable/);
  await expect(page.getByLabel("Peso", { exact: true })).toHaveValue("5000");

  await page.goto(`/mis-mascotas/${id}/registrar/otra-cosa`);
  await expect(page.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
});

test("otra cuenta no puede registrar en el expediente, ni con el enlace ni con la API", async ({ browser }) => {
  const contextoA = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const a = await contextoA.newPage();
  await crearCuentaConfirmada(a, correoDePrueba("expediente-a"));
  const id = await registrarMascota(a, { nombre: "Privada", especie: "Pez" });

  const contextoB = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const b = await contextoB.newPage();
  const correoB = correoDePrueba("expediente-b");
  await crearCuentaConfirmada(b, correoB);

  await b.goto(`/mis-mascotas/${id}/registrar/nota`);
  await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();

  const supabase = await comoPersona(correoB);
  const { error } = await supabase.rpc("record_health", {
    p_animal_id: id,
    p_kind: "note",
    p_occurred_on: "2026-12-01",
    p_note: "intruso",
  });
  expect(error?.code).toBe("42501");

  await contextoA.close();
  await contextoB.close();
});
