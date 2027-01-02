import { expect, test, type Page } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { elegir, parte, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Tratamientos (hito 3, PR B; maqueta sección 16): crear, pestaña
 * Cuidados, detalle, calendario .ics, cambiar horario y terminar, contra
 * Supabase LOCAL. Crean cuentas con correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const boton = (page: Page, nombre: string) => page.getByRole("button", { name: nombre, exact: true }).filter({ visible: true });

test("teléfono: crear en su ventana, consultar, calendario, cambiar horario y terminar", async ({ page, request, playwright }) => {
  const correo = correoDePrueba("tratamiento");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  await page.setViewportSize(TELEFONO);

  // Salud vacía y «Registro rápido» ofrece Tratamiento (ya no «Pronto»).
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByRole("tab", { name: "Salud" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: /Agrega un tratamiento/ })).toBeVisible();
  await page.getByRole("button", { name: "Registro rápido" }).click();
  await page.getByRole("link", { name: /Tratamiento/ }).click();
  const registrar = page.getByRole("dialog", { name: "Tratamiento de Max" });
  await expect(registrar).toBeVisible();

  // Todo a la vista; el nombre y la cantidad son obligatorios.
  await registrar.getByLabel("Cantidad por toma").fill("0");
  await boton(page, "Activar tratamiento").click();
  await expect(registrar.getByText("Escribe el nombre del medicamento.")).toBeVisible();
  await expect(registrar.getByText("La cantidad debe ser mayor que cero.")).toBeVisible();
  await sinViolaciones(page);
  await registrar.getByLabel("¿Cómo se llama?").fill("Amoxicilina 250 mg");
  await registrar.getByLabel("Cantidad por toma").fill("1");
  await parte(registrar, "¿Cómo se da?");
  await registrar.getByRole("button", { name: "Por la boca", exact: true }).click();
  await expect(registrar.getByRole("button", { name: /^¿Cómo se da\?: Por la boca/ })).toBeVisible();
  await parte(registrar, "¿Quién lo indicó?");
  await registrar.getByRole("combobox", { name: "¿Quién lo indicó?" }).fill("Dra. Ruiz");

  // Ya trae lo más común: dos al día, a las 8:00 y 20:00, desde hoy y por 7 días.
  await expect(registrar.getByLabel("Hora 1")).toHaveText(/8:00/);
  await expect(registrar.getByLabel("Hora 2")).toHaveText(/20:00/);
  await expect(registrar.getByRole("button", { name: /^¿Cuándo empieza\?: Hoy/ })).toBeVisible();
  await expect(registrar.getByRole("button", { name: /^¿Cuánto dura\?: 7 días/ })).toBeVisible();
  await expect(registrar.getByText(/^14\s*tomas en total/)).toBeVisible();
  await registrar.getByRole("button", { name: "Agregar indicaciones" }).click();
  await registrar.getByLabel("Algo que debas recordar").fill("Con comida.");
  await sinViolaciones(page);
  await boton(page, "Activar tratamiento").click();

  // Detalle.
  await expect(page.getByText("Tratamiento activado.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Amoxicilina 250 mg" })).toBeVisible();
  await expect(page.getByText("de 14 tomas dadas")).toBeVisible();
  await expect(page.getByText("Con comida.")).toBeVisible();
  await sinViolaciones(page);
  const detalle = page.url().split("?")[0]!;

  // Calendario: hoja con aviso y descarga .ics con las tomas que faltan.
  await page.getByRole("button", { name: "Añadir a mi calendario" }).click();
  const hoja = page.getByRole("dialog", { name: "Añadir a tu calendario" });
  await expect(hoja.getByText(/no se actualiza solo/)).toBeVisible();
  const descarga = page.waitForEvent("download");
  await hoja.getByRole("link", { name: "Descargar archivo de calendario" }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe("amoxicilina-250-mg-max.ics");
  const ics = await (await request.fetch(`${detalle}/calendario`, { headers: { cookie: await cookies(page) } })).text();
  expect(ics).toContain("BEGIN:VCALENDAR");
  expect(ics).toContain("SUMMARY:Tratamiento de Max: Amoxicilina 250 mg");
  expect(ics).toContain("TRIGGER:PT0M");
  const eventos = ics.match(/BEGIN:VEVENT/g)?.length ?? 0;
  expect(eventos).toBeGreaterThanOrEqual(12);
  expect(eventos).toBeLessThanOrEqual(14);
  // Sin sesión, el archivo no existe.
  const anonimo = await playwright.request.newContext({ baseURL: new URL(detalle).origin });
  const sinSesion = await anonimo.get(`${new URL(detalle).pathname}/calendario`, { maxRedirects: 0 });
  expect([307, 404]).toContain(sinSesion.status());
  expect(await sinSesion.text()).not.toContain("BEGIN:VCALENDAR");
  await anonimo.dispose();

  // Perfil: Salud con el avance y Resumen con su próxima toma.
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByRole("heading", { name: "Activo ahora" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Amoxicilina 250 mg.*0 de 14 tomas/ })).toBeVisible();
  await page.getByRole("tab", { name: "Resumen" }).click();
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText("Amoxicilina 250 mg");

  // Mismo medicamento: avisa antes de crear otro.
  await page.goto(`/mis-mascotas/${id}/registrar/tratamiento`);
  await page.getByLabel("¿Cómo se llama?").fill("amoxicilina 250 MG");
  await expect(page.getByText(/Ya hay un tratamiento activo con «Amoxicilina 250 mg»/)).toBeVisible();

  // Cambiar horario = terminar y crear uno nuevo con los datos llenos (D3).
  await page.goto(detalle);
  await page.getByRole("link", { name: "Cambiar horario" }).click();
  await expect(page.getByLabel("¿Cómo se llama?")).toHaveValue("Amoxicilina 250 mg");
  await expect(page.getByText(/Ya hay un tratamiento activo/)).toBeHidden();
  await page.getByRole("radio", { name: "Cada X horas" }).check();
  await page.getByRole("button", { name: "8 h", exact: true }).click();
  await expect(page.getByText(/Al activarlo terminará el tratamiento actual de «Amoxicilina 250 mg»/).filter({ visible: true })).toBeVisible();
  await boton(page, "Activar tratamiento").click();
  await expect(page.getByText("Tratamiento activado.")).toBeVisible();
  await expect(page.getByText(/cada 8 horas/i).first()).toBeVisible();

  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByRole("link", { name: /Amoxicilina 250 mg.*terminado el/ })).toBeVisible();

  // Terminar antes: confirma y cancela las tomas que faltan.
  await page.getByRole("link", { name: /cada 8 horas/ }).click();
  await page.getByRole("button", { name: "Terminar", exact: true }).click();
  const ventana = page.getByRole("dialog", { name: "¿Terminar el tratamiento?" });
  await sinViolaciones(page);
  await ventana.getByRole("button", { name: "Terminar", exact: true }).click();
  await expect(page.getByText("Tratamiento terminado. Las tomas que faltaban se cancelaron.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Añadir a mi calendario" })).toBeHidden();
});

test("escritorio: crear en una página, ver las tomas y marcarlas en el detalle", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("tratamiento-ancho"));
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}/registrar/tratamiento`);
  const activar = boton(page, "Activar tratamiento");
  const tomas = (n: number) => expect(page.getByText(new RegExp(`^${n}\\s*tomas en total`)).filter({ visible: true })).toBeVisible();

  // Lo que falta se marca aquí mismo; Enter no activa por descuido.
  await activar.click();
  await expect(page.getByText("Escribe el nombre del medicamento.")).toBeVisible();
  await page.getByLabel("¿Cómo se llama?").fill("Amoxicilina");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/registrar\/tratamiento$/);

  // El resumen acompaña cada cambio.
  await tomas(14);
  await parte(page, "¿Cuánto dura?");
  await page.getByRole("button", { name: "10 días", exact: true }).click();
  await tomas(20);
  await parte(page, "¿Cuánto dura?");
  await page.getByRole("button", { name: "Otro número" }).click();
  await page.getByLabel("¿Cuántos días?").fill("9");
  await page.getByRole("radio", { name: "Cada X horas" }).check();
  await page.getByRole("button", { name: "Otro tiempo" }).click();
  await page.getByRole("combobox", { name: "Tiempo entre tomas" }).click();
  await page.getByRole("option", { name: "8 horas", exact: true }).click();
  await elegir(page, "Primera toma", "0:00");
  await tomas(27);
  await page.getByRole("button", { name: "Más", exact: true }).click();
  await expect(page.getByLabel("Cantidad por toma")).toHaveValue("1.5");
  await page.getByRole("button", { name: "Menos", exact: true }).click();
  await sinViolaciones(page);
  await activar.click();

  // Detalle: la base creó las mismas 27 tomas; la de las 0:00 ya se puede dar.
  await expect(page.getByText("Tratamiento activado.")).toBeVisible();
  const dadas = (n: number) => expect(page.getByText(new RegExp(`^${n}\\s*de 27 tomas dadas`))).toBeVisible();
  await dadas(0);
  await sinViolaciones(page);
  await page.getByRole("button", { name: /^Dar la de las / }).click();
  await dadas(1);
  await page.getByRole("button", { name: "Deshacer" }).click();
  await dadas(0);

  // Tocar una toma: marcarla u omitirla, y después corregirla.
  await page.getByRole("button", { name: /0:00/ }).filter({ hasNotText: "Dar la" }).first().click();
  const toma = page.getByRole("dialog", { name: "Toma de Nala" });
  await expect(toma.getByRole("radio", { name: "Sí, ahora" })).toBeChecked();
  await toma.getByRole("radio", { name: "No se la di" }).check();
  await sinViolaciones(page);
  await toma.getByRole("button", { name: "Guardar" }).click();
  const omitida = page.getByRole("button", { name: /0:00.*omitida/i });
  await omitida.click();
  const corregir = page.getByRole("dialog", { name: "Corregir toma" });
  await corregir.getByRole("radio", { name: "Todavía no" }).check();
  await corregir.getByRole("button", { name: "Guardar cambio" }).click();
  await expect(corregir).toBeHidden();
  await expect(omitida).toHaveCount(0);

  // Más de 7 días: se recorren por grupos.
  await page.getByRole("button", { name: "Días siguientes" }).click();
  await expect(page.getByRole("button", { name: "Días siguientes" })).toBeDisabled();

  // Las acciones viven en la barra y en la columna derecha.
  await expect(page.getByRole("link", { name: "Cambiar horario" })).toBeVisible();
  await page.getByRole("button", { name: "Añadir a mi calendario" }).click();
  await page.getByRole("dialog", { name: "Añadir a tu calendario" }).getByRole("button", { name: "Ahora no" }).click();
  await page.getByRole("button", { name: "Terminar", exact: true }).click();
  await page.getByRole("dialog", { name: "¿Terminar el tratamiento?" }).getByRole("button", { name: "Terminar", exact: true }).click();
  await expect(page.getByText("Tratamiento terminado. Las tomas que faltaban se cancelaron.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Cambiar horario" })).toBeHidden();
});

async function cookies(page: Page) {
  return (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
}
