import { expect, test, type Page } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { fechaEnFrase, parte, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Vacunas y revisiones para preguntar al veterinario, contra Supabase LOCAL.
 * Crean cuentas con correo, así que corren solo en escritorio. Las reglas van en
 * preguntar-reglas.spec.ts.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

const titulo = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const tarjeta = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
/** Lo demás de cada una (su fuente y qué responder) está al abrirla. */
const abrir = async (page: Page, name: string) => {
  await expect(tarjeta(page, name)).toBeVisible();
  const ver = tarjeta(page, name).getByRole("button", { expanded: false });
  if (await ver.count()) await ver.click();
  return tarjeta(page, name);
};
const llevar = (page: Page, name: string) => tarjeta(page, name).getByRole("button", { name: `Llevar a la cita: ${name}` });
const TITULO = "Para preguntar al veterinario";
const aviso = (page: Page, text: string) => page.locator("[aria-live]").filter({ hasText: text });

test("se responde a cada una, se guarda y se puede deshacer", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("preguntar-perro"));
  const id = await registrarMascota(page, { nombre: "Canela", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}`);
  await page.getByRole("link", { name: /Para preguntar a su veterinario.*3 vacunas/ }).click();
  await expect(titulo(page, TITULO)).toBeVisible();
  await expect(page.getByText("No sabemos su edad")).toBeVisible();
  await expect(page.getByRole("link", { name: /Fuente: Norma oficial mexicana/ }).filter({ visible: true }).first()).toHaveAttribute("href", /dof\.gob\.mx/);
  await sinViolaciones(page);

  await llevar(page, "Rabia").click();
  await expect(aviso(page, "Guardada en sus preguntas")).toBeVisible();
  await expect(page.getByRole("heading", { name: "1 pregunta va a su cita" })).toBeVisible();

  await (await abrir(page, "Leptospirosis")).getByRole("button", { name: "No le toca" }).click();
  await expect(tarjeta(page, "Leptospirosis")).toHaveCount(0);
  await expect(titulo(page, TITULO)).toBeFocused();
  await expect(aviso(page, "Ya no la sugerimos")).toBeVisible();

  await (await abrir(page, "Múltiple")).getByRole("button", { name: "Ya la tiene" }).click();
  const ventana = page.getByRole("dialog");
  await expect(ventana.getByRole("heading", { name: /¿Sabes cuándo se la pusieron\?/ })).toBeVisible();
  await sinViolaciones(page);
  await ventana.getByRole("button", { name: /No lo recuerdo/ }).click();
  await expect(ventana).toBeHidden();
  await expect(aviso(page, "Anotado")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(llevar(page, "Rabia")).toHaveAttribute("aria-pressed", "true");
  await expect(tarjeta(page, "Múltiple")).toHaveCount(0);
  await expect(page.getByText("Leptospirosis, dijiste que no")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Deshacer: Leptospirosis" }).click();
  await expect(tarjeta(page, "Leptospirosis")).toBeVisible();
  await expect(aviso(page, "De vuelta en la lista")).toBeVisible();
});

test("la fecha se anota desde ahí, y la vacuna queda resuelta", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("preguntar-fecha"));
  const id = await registrarMascota(page, { nombre: "Canela", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}/preguntar`);
  await (await abrir(page, "Rabia")).getByRole("button", { name: "Ya la tiene" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Sí, más o menos/ }).click();
  await expect(page.getByRole("button", { name: "Rabia", exact: true })).toHaveAttribute("aria-pressed", "true");
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", "2026-01-10");
  await page.getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(page.locator("[data-toast]")).toHaveText("Vacuna guardada.");
  await page.goto(`/mis-mascotas/${id}/preguntar`);
  await expect(page.getByText("Rabia, la última: 10 ene 2026")).toBeVisible();
  await expect(tarjeta(page, "Rabia")).toHaveCount(0);
});

test("cómo vive cambia la lista, y sus antecedentes también", async ({ page }, info) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("preguntar-gato"));
  const id = await registrarMascota(page, { nombre: "Michi", especie: "Gato" });
  await page.goto(`/mis-mascotas/${id}/preguntar`);
  const vida = page.getByRole("group", { name: "¿Cómo vive Michi?" });
  await expect(tarjeta(page, "Leucemia felina")).toHaveCount(0);
  await vida.getByRole("button", { name: "Sale a la calle" }).click();
  await expect(tarjeta(page, "Leucemia felina")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(vida.getByRole("button", { name: "Sale a la calle" })).toHaveAttribute("aria-pressed", "true");
  await vida.getByRole("button", { name: "Nada de esto" }).click();
  await expect(vida.getByRole("button", { name: "Sale a la calle" })).toHaveAttribute("aria-pressed", "false");
  await expect(tarjeta(page, "Leucemia felina")).toHaveCount(0);

  // Una sospecha solo se pregunta; una reacción se avisa antes de vacunar.
  await page.getByRole("link", { name: "¿Tiene alguna afección o alergia?" }).click();
  const ventana = page.getByRole("dialog", { name: "Antecedente de Michi" });
  const guardar = async () => {
    await ventana.getByRole("button", { name: "Guardar" }).click();
    await expect(ventana).toBeHidden();
  };
  await page.getByRole("button", { name: "Enfermedad", exact: true }).click();
  await expect(ventana.getByText("Qué cambia con esto")).toBeVisible();
  await ventana.getByRole("button", { name: "Escribirlo" }).click();
  await ventana.getByRole("combobox", { name: /^¿(Qué tiene|A qué|Qué le pasó)/ }).fill("Diabetes");
  await expect(ventana.getByText("Control completo de su diabetes")).toBeVisible();
  await expect(ventana.getByRole("link", { name: /AAHA 2018/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath("ventana.png") });
  await sinViolaciones(page);
  await parte(ventana, "¿Quién lo dijo?");
  await ventana.getByRole("radio", { name: "Es sospecha mía" }).check();
  await expect(ventana.getByText("Suma una pregunta")).toBeVisible();
  await guardar();
  await expect(page.getByText("Falta que lo confirme su veterinario")).toBeVisible();
  await page.getByRole("button", { name: "Alergia", exact: true }).click();
  await ventana.getByRole("radio", { name: "Reacción" }).check();
  await ventana.getByRole("button", { name: "Escribirlo" }).click();
  await ventana.getByRole("combobox", { name: /^¿(Qué tiene|A qué|Qué le pasó)/ }).fill("Vacuna");
  await ventana.getByRole("button", { name: "Nota", exact: true }).click();
  await ventana.getByLabel(/^Nota/).fill("Se le hinchó la cara");
  await guardar();
  await expect(page.getByText("Guardado: ajustamos sus revisiones")).toBeVisible();
  await page.getByRole("link", { name: /^5 cosas para preguntar/ }).click();
  await expect(tarjeta(page, "Confirmar: diabetes").getByText("Por tu sospecha")).toBeVisible();
  await expect(tarjeta(page, "Cómo ponerle las próximas vacunas")).toBeVisible();
  await expect(page.getByText("Ya tuvo una reacción a una vacuna. Se le hinchó la cara.")).toBeVisible();

  // Al confirmarla, su revisión toma el lugar de la pregunta y se responde igual que las demás.
  await page.getByRole("link", { name: "Ver antecedentes" }).click();
  await page.getByRole("button", { name: "Editar Diabetes" }).click();
  const editar = page.getByRole("dialog", { name: "Editar antecedente de Michi" });
  await parte(editar, "¿Quién lo dijo?");
  await editar.getByRole("radio", { name: "Su veterinario" }).check();
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Para preguntar: control completo de su diabetes, cada 6 meses")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Guardado: ajustamos sus revisiones").filter({ visible: true })).toHaveCount(0, { timeout: 10_000 });
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("antecedentes.png"), fullPage: true });
  await page.getByRole("link", { name: /^5 cosas para preguntar/ }).click();
  await expect(tarjeta(page, "Confirmar: diabetes")).toHaveCount(0);
  await expect(page.getByText("Tiene diabetes.")).toBeVisible();
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("lista.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("lista-celular.png"), fullPage: true });
  await (await abrir(page, "Control completo de su diabetes")).getByRole("button", { name: "Ya se hizo" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Menos de 6 meses/ }).click();
  await expect(page.getByText("Control completo de su diabetes, ya se hizo")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("link", { name: /Para preguntar a su veterinario.*Según su edad, su raza y sus antecedentes/ }).first()).toBeVisible();
});

test("lo ajeno no se abre, y las especies sin lista no la ofrecen", async ({ page, browser }) => {
  await crearCuentaConfirmada(page, correoDePrueba("preguntar-duena"));
  const id = await registrarMascota(page, { nombre: "Copo", especie: "Conejo" });
  await page.goto(`/mis-mascotas/${id}/preguntar`);
  await expect(tarjeta(page, "Revisión anual, con dientes")).toBeVisible();
  await expect(page.getByText("Sus vacunas las decide su veterinario")).toBeVisible();
  await sinViolaciones(page);

  const otra = await browser.newContext();
  const ajena = await otra.newPage();
  await crearCuentaConfirmada(ajena, correoDePrueba("preguntar-ajena"));
  await ajena.goto(`/mis-mascotas/${id}/preguntar`);
  await expect(ajena.getByText("Para preguntar")).toHaveCount(0);
  await otra.close();
});

test("lo marcado va a la cita: al agendar y a una que ya existe", async ({ page }, info) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("preguntar-cita"));
  const id = await registrarMascota(page, { nombre: "Canela", especie: "Perro" });
  const rabia = "¿Le toca la vacuna contra la rabia?";
  const lepto = "¿Le toca la vacuna contra la leptospirosis?";
  const multiple = "¿Le toca la vacuna múltiple?";
  const quitar = (question: string) => page.getByRole("button", { name: `Quitar pregunta: ${question}` });

  // Sin marcar nada, la cita empieza con todas.
  await page.goto(`/mis-mascotas/${id}/preguntar`);
  await expect(page.getByRole("link", { name: "Agendar cita con todas" })).toBeVisible();
  await page.getByRole("link", { name: "Agendar cita" }).click();
  // Lleva vacunas y también lo del gusano del corazón: no va solo a vacunarse.
  await expect(page.getByRole("radio", { name: "Revisión general" })).toBeChecked();
  for (const question of [rabia, multiple, lepto, "¿Necesita un preventivo de gusano del corazón?"]) await expect(quitar(question)).toBeVisible();

  // Al volver y marcar dos, y tocar el botón enseguida, llegan solo esas.
  await page.goBack();
  await llevar(page, "Rabia").click();
  await llevar(page, "Leptospirosis").click();
  await page.getByRole("link", { name: "Agendar cita" }).click();
  await expect(quitar(rabia)).toBeVisible();
  await expect(quitar(lepto)).toBeVisible();
  await expect(quitar(multiple)).toHaveCount(0);
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("agendar.png"), fullPage: true });

  // La ventana del perfil también las trae; ahí se quita una y se agenda.
  await page.goto(`/mis-mascotas/${id}`);
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Cita", exact: true }).click();
  const ventana = page.getByRole("dialog", { name: "Cita para Canela" });
  await ventana.getByRole("button", { name: `Quitar pregunta: ${lepto}` }).click();
  // La lista se acorta con una animación: el campo de abajo se toca cuando ya llegó a su sitio.
  await expect(ventana.getByRole("button", { name: `Quitar pregunta: ${lepto}` })).toHaveCount(0);
  await fechaEnFrase(page, "¿Qué día?", new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10), "Otro día");
  await ventana.getByRole("button", { name: "Agendar cita" }).click();
  await expect(page).toHaveURL(/\/citas\/[0-9a-f-]{36}/);
  await expect(quitar(rabia)).toBeVisible();
  await expect(quitar(lepto)).toHaveCount(0);

  // Con cita, la que falta se agrega desde la lista.
  await page.goto(`/mis-mascotas/${id}/preguntar`);
  await expect(page.getByText("Falta agregar 1 pregunta.")).toBeVisible();
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("falta.png"), fullPage: true });
  await page.getByRole("button", { name: "Agregar a su cita" }).click();
  await expect(aviso(page, "Agregadas a su cita")).toBeVisible();
  await expect(page.getByText(/^Lo que marcaste ya va en su cita del/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await sinViolaciones(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: info.outputPath("celular.png"), fullPage: true });
  await page.getByRole("link", { name: "Ver su cita" }).click();
  await expect(quitar(rabia)).toHaveCount(1);
  await expect(quitar(lepto)).toBeVisible();

  // Otra cita no repite lo que ya lleva la próxima.
  await page.goto(`/mis-mascotas/${id}/registrar/cita`);
  await expect(page.getByRole("button", { name: "Agendar cita" })).toBeVisible();
  await expect(quitar(rabia)).toHaveCount(0);
});
