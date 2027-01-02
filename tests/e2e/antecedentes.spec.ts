import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { draftFromAlert, splitAlerts, withoutAlert } from "../../src/domain/conditions/conditions";
import { correoDePrueba } from "./helpers/correo";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { parte, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Afecciones y antecedentes contra Supabase LOCAL. Crean cuentas con correo,
 * así que corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const ventana = (page: Page, nombre = /^(Antecedente|Editar antecedente) de /) => page.getByRole("dialog", { name: nombre });
const guardar = async (page: Page) => {
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await expect(ventana(page)).toBeHidden();
};

test("reglas: el texto de antes se separa sin perder nada", () => {
  const texto = "Alergia al pollo. Epilepsia desde 2024;\nToma 2.5 mg de medicina\n\n";
  expect(splitAlerts(texto)).toEqual(["Alergia al pollo", "Epilepsia desde 2024", "Toma 2.5 mg de medicina"]);
  expect(withoutAlert(texto, "Epilepsia desde 2024")).toBe("Alergia al pollo\nToma 2.5 mg de medicina");
  expect(withoutAlert("Asma", "Asma")).toBeNull();
  expect(draftFromAlert("Alergia a la penicilina", "allergy")).toMatchObject({ kind: "allergy", name: "Penicilina" });
  expect(draftFromAlert("Epilepsia desde 2024", "condition")).toMatchObject({ kind: "condition", name: "Epilepsia", year: "2024", resolved: false });
  expect(draftFromAlert("Cirugía de rodilla en 2020", "past")).toMatchObject({ kind: "surgery", name: "Cirugía de rodilla", year: "2020" });
  expect(draftFromAlert("Moquillo 2020", "past")).toMatchObject({ kind: "condition", name: "Moquillo", resolved: true });
  const largo = `Alergia a ${"algo ".repeat(40)}`.trim();
  expect(draftFromAlert(largo, "allergy").note).toBe(largo);
});

test("agregar, corregir y anular; el perfil lleva ahí y Editar los abre encima", async ({ page }, info) => {
  test.slow();
  await crearCuentaConfirmada(page, correoDePrueba("antecedentes"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });

  // La invitación del perfil.
  await page.goto(`/mis-mascotas/${id}`);
  await page.getByRole("link", { name: /¿Tiene alguna afección o alergia\?/ }).click();
  await expect(page.getByRole("heading", { name: "¿Thor tiene algo que cuidar?" })).toBeVisible();
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("vacio.png"), fullPage: true });

  // «No tiene ninguna» queda con su fecha.
  await page.getByRole("button", { name: "No tiene ninguna" }).click();
  await expect(page.getByRole("heading", { name: "Thor no tiene ninguna" })).toBeVisible();
  await expect(page.getByText("Anotado con la fecha de hoy")).toBeVisible();
  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("link", { name: /Ninguna que sepas/ })).toBeVisible();
  await page.goto(`/mis-mascotas/${id}/ficha`);
  await expect(page.getByRole("img", { name: /Vista previa/ })).toContainText("Ninguna conocida, según su responsable");

  // Una afección con todos sus datos.
  await page.goto(`/mis-mascotas/${id}/antecedentes`);
  await page.getByRole("button", { name: "Enfermedad", exact: true }).click();
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await expect(ventana(page).getByText("Escribe qué es para guardarlo.")).toBeVisible();
  const nombre = ventana(page).getByRole("combobox", { name: /^¿(Qué tiene|A qué|Qué le pasó)/ });
  await expect(nombre).toBeFocused();
  await nombre.fill("epi");
  await page.getByRole("option", { name: "Epilepsia" }).click();
  await parte(ventana(page), "¿Toma medicina para esto?");
  await ventana(page).getByRole("radio", { name: "Sí", exact: true }).check();
  await ventana(page).getByRole("button", { name: "Desde cuándo" }).click();
  await ventana(page).getByLabel("Año").fill("2999");
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await expect(ventana(page).getByText(/Escribe un año válido/)).toBeVisible();
  // Un error no borra lo escrito.
  await expect(ventana(page).getByRole("button", { name: "Epilepsia", exact: true })).toHaveAttribute("aria-pressed", "true");
  await ventana(page).getByLabel("Año").fill("2025");
  await parte(ventana(page), "¿Quién lo dijo?");
  await ventana(page).getByRole("combobox", { name: /¿Qué veterinario\?/ }).fill("Dra. Elena Prueba");
  await page.keyboard.press("Escape");
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("ventana.png") });
  await guardar(page);
  await expect(page.getByText("Guardado: ajustamos sus revisiones")).toBeVisible();
  await expect(page.getByText("Para preguntar: sangre y nivel de su medicina, cada 6 meses")).toBeVisible();
  await expect(page.getByText("Desde 2025, lo dijo Dra. Elena Prueba, toma medicina")).toBeVisible();

  // Una sospecha, una alergia y una cirugía.
  await page.getByRole("button", { name: "Enfermedad", exact: true }).click();
  await ventana(page).getByRole("button", { name: "Escribirlo" }).click();
  await ventana(page).getByRole("combobox", { name: /^¿(Qué tiene|A qué|Qué le pasó)/ }).fill("Artrosis");
  await parte(ventana(page), "¿Quién lo dijo?");
  await ventana(page).getByRole("radio", { name: "Es sospecha mía" }).check();
  await expect(ventana(page).getByRole("button", { name: /^¿Toma medicina para esto\?/ })).toHaveCount(0);
  await expect(ventana(page).getByRole("combobox", { name: /¿Qué veterinario\?/ })).toHaveCount(0);
  await guardar(page);
  await expect(page.getByText("Falta que lo confirme su veterinario")).toBeVisible();
  await page.getByRole("button", { name: "Alergia", exact: true }).click();
  await ventana(page).getByRole("button", { name: "Escribirlo" }).click();
  await ventana(page).getByRole("combobox", { name: /^¿(Qué tiene|A qué|Qué le pasó)/ }).fill("Pollo");
  await ventana(page).getByRole("button", { name: "Nota", exact: true }).click();
  await ventana(page).getByLabel(/^Nota/).fill("Se rasca y le salen ronchas");
  await guardar(page);
  await page.getByRole("button", { name: "Cirugía o lesión", exact: true }).click();
  await ventana(page).getByRole("button", { name: "Escribirlo" }).click();
  await ventana(page).getByRole("combobox", { name: /^¿(Qué tiene|A qué|Qué le pasó)/ }).fill("Fractura");
  await guardar(page);
  for (const titulo of ["No le den", "Lo que tiene", "Lo que ya pasó"]) {
    await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
  }
  await expect(page.getByText("Guardado en sus antecedentes").filter({ visible: true })).toHaveCount(0, { timeout: 10_000 });
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("pagina.png"), fullPage: true });
  await page.setViewportSize(TELEFONO);
  await page.screenshot({ path: info.outputPath("pagina-celular.png"), fullPage: true });
  await sinViolaciones(page);

  // Corregir: ya se le quitó. Pasa a su lugar.
  await page.getByRole("button", { name: "Editar Artrosis" }).click();
  await expect(ventana(page).getByRole("button", { name: "¿Quién lo dijo?: Sospecha mía" })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath("ventana-celular.png") });
  await parte(ventana(page), "¿Cómo está?");
  await ventana(page).getByRole("radio", { name: "Ya pasó" }).check();
  await guardar(page);
  await expect(page.getByRole("region", { name: "Lo que ya pasó" }).getByRole("button", { name: "Editar Artrosis" })).toBeVisible();

  // Anular pide confirmación.
  await page.getByRole("button", { name: "Editar Fractura" }).click();
  await ventana(page).getByRole("button", { name: "Anular" }).click();
  await ventana(page, /¿Anular «Fractura»\?/).getByRole("button", { name: "Anular", exact: true }).click();
  await expect(page.getByText("Anulado: ya no sale en su ficha")).toBeVisible();
  await expect(page.getByRole("button", { name: "Editar Fractura" })).toHaveCount(0);

  // El perfil lo dice en su panel, y Editar lleva a la página.
  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("link", { name: /Afecciones y antecedentes.*Epilepsia, Alergia: pollo/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /¿Tiene alguna afección/ })).toHaveCount(0);
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("perfil-celular.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: info.outputPath("perfil.png"), fullPage: true });
  await page.goto(`/mis-mascotas/${id}/editar?dato=care`);
  await page.screenshot({ path: info.outputPath("editar.png"), fullPage: true });
  // En Editar se abren encima, sin salir de la página.
  await page.getByRole("button", { name: /Afecciones y antecedentes/ }).click();
  await expect(page.getByRole("dialog", { name: /Afecciones y antecedentes/ })).toBeVisible();
  await expect(page).toHaveURL(/\/editar\?dato=care$/);
});

test("el texto de antes se clasifica y otra persona no ve nada", async ({ page, browser }, info) => {
  test.slow();
  const correo = correoDePrueba("texto-de-antes");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Gato" });
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA });
  await supabase.from("animals").update({ health_alerts: "Alergia al pollo\nDiabetes desde 2024\nLe gusta el sol" }).eq("id", id);

  // Mientras no se clasifique, sigue a la vista y en la ficha.
  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("link", { name: /Alergia al pollo, Diabetes desde 2024 y 1 más/ }).first()).toBeVisible();
  await page.goto(`/mis-mascotas/${id}/ficha`);
  await expect(page.getByRole("img", { name: /Vista previa/ })).toContainText("Diabetes desde 2024");

  await page.goto(`/mis-mascotas/${id}/antecedentes`);
  await sinViolaciones(page);
  await page.screenshot({ path: info.outputPath("texto.png"), fullPage: true });
  await page.getByRole("group", { name: "Qué es «Alergia al pollo»" }).getByRole("button", { name: "Alergia" }).click();
  await expect(ventana(page).locator('input[name="name"]')).toHaveValue("Pollo");
  await guardar(page);
  await page.getByRole("group", { name: "Qué es «Diabetes desde 2024»" }).getByRole("button", { name: "Enfermedad" }).click();
  await expect(ventana(page).getByLabel("Año")).toHaveValue("2024");
  await guardar(page);
  await page.getByRole("button", { name: "Quitar «Le gusta el sol»" }).click();
  await ventana(page, /¿Quitar este texto\?/).getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ya lo tenías escrito" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Editar Pollo" })).toBeVisible();
  await expect(page.getByText("Desde 2024, lo dijo su veterinario")).toBeVisible();
  const { data } = await supabase.from("animals").select("health_alerts").eq("id", id).single();
  expect(data?.health_alerts).toBeNull();

  const otra = await browser.newPage();
  await crearCuentaConfirmada(otra, correoDePrueba("ajena"));
  await otra.goto(`/mis-mascotas/${id}/antecedentes`);
  await expect(otra.getByRole("heading", { name: "No encontramos este animal" })).toBeVisible();
  await otra.close();
});
