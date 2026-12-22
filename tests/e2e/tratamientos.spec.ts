import { expect, test } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { elegir, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Tratamientos (hito 3, PR B; maqueta sección 16): crear por pasos, pestaña
 * Cuidados, detalle, calendario .ics, cambiar horario y terminar, contra
 * Supabase LOCAL. Crean cuentas con correo, así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const continuar = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Continuar" }).click();

test("crear, consultar, calendario, cambiar horario y terminar", async ({ page, request, playwright }) => {
  const correo = correoDePrueba("tratamiento");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Max", especie: "Perro" });

  // Cuidados vacío y «Registrar» ofrece Tratamiento (ya no «Pronto»).
  await page.goto(`/mis-mascotas/${id}?vista=cuidados`);
  await expect(page.getByRole("tab", { name: "Cuidados" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("No hay tratamientos.")).toBeVisible();
  await page.getByRole("button", { name: "Registrar" }).click();
  await page.getByRole("link", { name: /Tratamiento/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tratamiento de Max" })).toBeVisible();

  // Paso 1: el nombre es obligatorio.
  await expect(page.getByText("Paso 1 de 5 · Medicamento")).toBeVisible();
  await continuar(page);
  await expect(page.getByText("Escribe el nombre del medicamento.")).toBeVisible();
  await page.getByLabel("Medicamento", { exact: true }).fill("Amoxicilina 250 mg");
  await page.getByLabel(/Indicación, tal como te la dieron/).fill("Una tableta cada 12 horas con comida, por 7 días.");
  await page.getByLabel(/¿Quién lo indicó\?/).fill("Dra. Ruiz");
  await sinViolaciones(page);
  await continuar(page);

  // Paso 2: cantidad, unidad (lista corta) y vía.
  await expect(page.getByText("Paso 2 de 5 · Dosis por toma")).toBeVisible();
  await page.getByLabel("Cantidad en cada toma").fill("0");
  await continuar(page);
  await expect(page.getByText("La cantidad debe ser mayor que cero.")).toBeVisible();
  await page.getByLabel("Cantidad en cada toma").fill("1");
  await elegir(page, "Vía (opcional)", "Por la boca");
  await continuar(page);

  // Paso 3: cada 12 horas desde las 8:00 → 8:00 y 20:00.
  await expect(page.getByText("Paso 3 de 5 · Horario")).toBeVisible();
  await expect(page.getByLabel("Hora 1")).toHaveText(/8:00/);
  await expect(page.getByLabel("Hora 2")).toHaveText(/20:00/);
  await sinViolaciones(page);
  await continuar(page);

  // Paso 4: empieza hoy, 7 días.
  await expect(page.getByText("Paso 4 de 5 · Duración")).toBeVisible();
  await expect(page.getByText(/Último día:/)).toBeVisible();
  await page.getByRole("button", { name: "Revisar" }).click();

  // Paso 5: resumen calculado por la base; nada guardado aún.
  await expect(page.getByRole("heading", { level: 1, name: "Revisa el tratamiento" })).toBeVisible();
  await expect(page.getByText("14 tomas")).toBeVisible();
  await expect(page.getByText(/Amoxicilina 250 mg: 1 tableta cada 12 horas, a las 8:00 y 20:00, del/)).toBeVisible();
  await expect(page.getByText(/Para Max · indicó Dra. Ruiz · Por la boca/)).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Activar tratamiento" }).click();

  // Detalle.
  await expect(page.getByText("Tratamiento activado.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Amoxicilina 250 mg" })).toBeVisible();
  await expect(page.getByText(/0 de 14 tomas/)).toBeVisible();
  await expect(page.getByText(/1 tableta cada 12 horas, a las 8:00 y 20:00, por la boca/)).toBeVisible();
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

  // Perfil: Cuidados con el avance y Resumen con la tarjeta del activo.
  await page.goto(`/mis-mascotas/${id}?vista=cuidados`);
  await expect(page.getByRole("heading", { name: "Tratamientos activos" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Amoxicilina 250 mg.*0 de 14 tomas/ })).toBeVisible();
  await page.getByRole("tab", { name: "Resumen" }).click();
  await expect(page.getByRole("link", { name: /Amoxicilina 250 mg/ }).filter({ visible: true })).toBeVisible();

  // Mismo medicamento: avisa antes de crear otro.
  await page.goto(`/mis-mascotas/${id}/registrar/tratamiento`);
  await page.getByLabel("Medicamento", { exact: true }).fill("amoxicilina 250 MG");
  await expect(page.getByText(/Ya hay un tratamiento activo con «Amoxicilina 250 mg»/)).toBeVisible();

  // Cambiar horario = terminar y crear uno nuevo con los datos llenos (D3).
  await page.goto(detalle);
  await page.getByRole("link", { name: "Cambiar horario" }).click();
  await expect(page.getByLabel("Medicamento", { exact: true })).toHaveValue("Amoxicilina 250 mg");
  await expect(page.getByText(/Ya hay un tratamiento activo/)).toBeHidden();
  await continuar(page);
  await continuar(page);
  await elegir(page, "Cada", "8 horas");
  await expect(page.getByLabel("Hora 3")).toHaveText(/16:00/);
  await continuar(page);
  await page.getByRole("button", { name: "Revisar" }).click();
  await expect(page.getByText(/Al activarlo terminará el tratamiento actual de «Amoxicilina 250 mg»/)).toBeVisible();
  await page.getByRole("button", { name: "Activar tratamiento" }).click();
  await expect(page.getByText("Tratamiento activado.")).toBeVisible();
  await expect(page.getByText(/cada 8 horas/).first()).toBeVisible();

  await page.goto(`/mis-mascotas/${id}?vista=cuidados`);
  await expect(page.getByRole("heading", { name: "Terminados" })).toBeVisible();

  // Terminar antes: confirma y cancela las tomas que faltan.
  await page.getByRole("link", { name: /cada 8 horas/ }).click();
  await page.getByRole("button", { name: "Terminar tratamiento" }).click();
  const ventana = page.getByRole("dialog", { name: "¿Terminar el tratamiento?" });
  await sinViolaciones(page);
  await ventana.getByRole("button", { name: "Terminar tratamiento" }).click();
  await expect(page.getByText("Tratamiento terminado. Las tomas que faltaban se cancelaron.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Añadir a mi calendario" })).toBeHidden();
});

async function cookies(page: import("@playwright/test").Page) {
  return (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
}
