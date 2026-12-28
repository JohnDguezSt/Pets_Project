import { expect, test, type Page } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { elegir, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Tratamientos (hito 3, PR B; maqueta sección 16): crear por pasos, pestaña
 * Cuidados, detalle, calendario .ics, cambiar horario y terminar, contra
 * Supabase LOCAL. Crean cuentas con correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const seguir = (page: Page) => page.getByRole("button", { name: "Seguir" }).filter({ visible: true }).click();
const paso = (page: Page, texto: string) => expect(page.getByText(texto).filter({ visible: true }).first()).toBeVisible();
const boton = (page: Page, nombre: string) => page.getByRole("button", { name: nombre, exact: true }).filter({ visible: true });

test("teléfono: crear por pasos, consultar, calendario, cambiar horario y terminar", async ({ page, request, playwright }) => {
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
  await expect(page.getByRole("heading", { level: 1, name: "¿Qué va a tomar?" })).toBeVisible();

  // Paso 1: el nombre y la cantidad son obligatorios.
  await paso(page, "1 de 5");
  await page.getByLabel("Cantidad por toma").fill("0");
  await seguir(page);
  await expect(page.getByText("Escribe el nombre del medicamento.")).toBeVisible();
  await expect(page.getByText("La cantidad debe ser mayor que cero.")).toBeVisible();
  await page.getByLabel("¿Cómo se llama?").fill("Amoxicilina 250 mg");
  await page.getByLabel(/¿Quién lo indicó\?/).fill("Dra. Ruiz");
  await page.getByLabel("Cantidad por toma").fill("1");
  await elegir(page, "Vía Opcional", "Por la boca");
  await sinViolaciones(page);
  await seguir(page);

  // Paso 2: dos al día, a las 8:00 y 20:00.
  await paso(page, "2 de 5");
  await expect(page.getByLabel("Hora 1")).toHaveText(/8:00/);
  await expect(page.getByLabel("Hora 2")).toHaveText(/20:00/);
  await sinViolaciones(page);
  await seguir(page);

  // Paso 3: empieza hoy, 7 días.
  await paso(page, "3 de 5");
  await expect(page.getByRole("radio", { name: "7 días" })).toBeChecked();
  await sinViolaciones(page);
  await seguir(page);

  // Paso 4: indicaciones, opcionales.
  await paso(page, "4 de 5");
  await page.getByLabel(/Algo que debas recordar/).fill("Con comida.");
  await seguir(page);

  // Paso 5: resumen; nada guardado aún.
  await expect(page.getByRole("heading", { level: 1, name: "Revisa y activa" })).toBeVisible();
  await expect(page.getByText("tomas en total").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("1 tableta, por la boca").filter({ visible: true })).toBeVisible();
  await sinViolaciones(page);
  await boton(page, "Activar").click();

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
  expect(ics).toContain("SUMMARY:Amoxicilina 250 mg · Max");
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

  // Perfil: Salud con el avance y Resumen con la tarjeta del activo.
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByRole("heading", { name: "Activo ahora" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Amoxicilina 250 mg.*0 de 14 tomas/ })).toBeVisible();
  await page.getByRole("tab", { name: "Resumen" }).click();
  await expect(page.getByRole("link", { name: /Amoxicilina 250 mg/ }).filter({ visible: true })).toBeVisible();

  // Mismo medicamento: avisa antes de crear otro.
  await page.goto(`/mis-mascotas/${id}/registrar/tratamiento`);
  await page.getByLabel("¿Cómo se llama?").fill("amoxicilina 250 MG");
  await expect(page.getByText(/Ya hay un tratamiento activo con «Amoxicilina 250 mg»/)).toBeVisible();

  // Cambiar horario = terminar y crear uno nuevo con los datos llenos (D3).
  await page.goto(detalle);
  await page.getByRole("link", { name: "Cambiar horario" }).click();
  await expect(page.getByLabel("¿Cómo se llama?")).toHaveValue("Amoxicilina 250 mg");
  await expect(page.getByText(/Ya hay un tratamiento activo/)).toBeHidden();
  await seguir(page);
  await page.getByRole("radio", { name: "Cada cierto tiempo" }).check();
  await elegir(page, "Tiempo entre tomas", "8 horas");
  await seguir(page);
  await seguir(page);
  await seguir(page);
  await expect(page.getByText(/Al activarlo terminará el tratamiento actual de «Amoxicilina 250 mg»/).filter({ visible: true })).toBeVisible();
  await boton(page, "Activar").click();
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
  const tomas = (n: number) => expect(page.getByText(new RegExp(`^${n}\\s*tomas en total$`)).filter({ visible: true })).toBeVisible();

  // Lo que falta se marca aquí mismo; Enter no activa por descuido.
  await activar.click();
  await expect(page.getByText("Escribe el nombre del medicamento.")).toBeVisible();
  await page.getByLabel("¿Cómo se llama?").fill("Amoxicilina");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/registrar\/tratamiento$/);

  // El resumen acompaña cada cambio.
  await expect(page.getByText("Amoxicilina", { exact: true }).filter({ visible: true })).toBeVisible();
  await tomas(14);
  await page.getByRole("radio", { name: "10 días" }).check();
  await tomas(20);
  await page.getByRole("radio", { name: "Otra", exact: true }).check();
  await page.getByLabel("¿Cuántos días?").fill("9");
  await page.getByRole("radio", { name: "Cada cierto tiempo" }).check();
  await elegir(page, "Tiempo entre tomas", "8 horas");
  await elegir(page, "Primera toma", "0:00");
  await tomas(27);
  await elegir(page, "Vía Opcional", "Por la boca");
  await expect(page.getByText("1 tableta, por la boca").filter({ visible: true })).toBeVisible();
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
  await page.getByRole("dialog").getByRole("button", { name: "Omitir" }).click();
  await sinViolaciones(page);
  await page.getByRole("dialog").getByRole("button", { name: "Omitir toma" }).click();
  const omitida = page.getByRole("button", { name: /0:00.*omitida/i });
  await omitida.click();
  const corregir = page.getByRole("dialog");
  await corregir.getByRole("radio", { name: /pendiente/ }).check();
  await corregir.getByRole("button", { name: "Guardar corrección" }).click();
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
