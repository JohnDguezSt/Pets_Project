import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { correoDePrueba } from "./helpers/correo";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { parte, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/* Ver, corregir y anular un registro en una ventana sobre el perfil (escritorio), contra Supabase LOCAL. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "La ventana es solo de escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

async function preparar(page: Page, prefijo: string) {
  const correo = correoDePrueba(prefijo);
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  expect((await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA })).error).toBeNull();
  const registrar = async (kind: "vaccine" | "weight" | "note", fecha: string, note?: string, details = {}) => {
    const { data, error } = await supabase.rpc("record_health", {
      p_animal_id: id,
      p_kind: kind,
      p_occurred_on: fecha,
      p_occurred_precision: "day",
      p_note: note,
      p_details: details,
    });
    expect(error).toBeNull();
    return data as string;
  };
  return { id, registrar };
}

test("vacuna: se ve, se corrige, se le adjunta un comprobante y se anula sin salir del perfil", async ({ page }) => {
  const { id, registrar } = await preparar(page, "detalle");
  await registrar("vaccine", "2026-03-12", undefined, {
    vaccine_name: "Rabia",
    next_due_on: "2027-03-12",
    administered_by: "Dra. Ruiz",
  });
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await page.waitForLoadState("networkidle");
  const perfil = page.url();

  await page.getByRole("link", { name: /Rabia/ }).click();
  const ventana = page.getByRole("dialog", { name: "Vacuna Rabia", exact: true });
  await expect(ventana.getByText("12 mar 2026")).toBeVisible();
  await expect(ventana.getByText("12 mar 2027")).toBeVisible();
  await expect(ventana.getByText("Dra. Ruiz")).toBeVisible();
  await sinViolaciones(page);
  // De dónde viene el dato, solo si se pregunta. Escape cierra ese globo, no la ventana.
  const origen = ventana.getByRole("button", { name: /De dónde viene/ });
  // Deslizar cierra el globo: primero se llega al botón.
  await origen.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await origen.click();
  await expect(page.getByText(/^Lo registraste tú el /)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(origen).toHaveAttribute("aria-expanded", "false");
  await expect(ventana).toBeVisible();

  // Corregir: volver regresa a los datos; el servidor marca lo que falta.
  await ventana.getByRole("button", { name: "Corregir" }).click();
  const corregir = page.getByRole("dialog", { name: "Corregir Rabia" });
  await parte(corregir, "¿Cuál le pusieron?");
  await expect(corregir.getByRole("combobox", { name: "Vacuna" })).toHaveValue("Rabia");
  await sinViolaciones(page);
  await corregir.getByRole("button", { name: "Volver al registro" }).click();
  await ventana.getByRole("button", { name: "Corregir" }).click();
  await parte(corregir, "¿Cuál le pusieron?");
  await corregir.getByRole("combobox", { name: "Vacuna" }).fill("");
  // Su lista puede quedar sobre el botón de guardar.
  await page.keyboard.press("Tab");
  await corregir.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(corregir.getByRole("combobox", { name: "Vacuna" })).toBeFocused();
  await corregir.getByRole("combobox", { name: "Vacuna" }).fill("Rabia");
  await page.keyboard.press("Tab");
  await parte(corregir, "Clínica o veterinario");
  await corregir.getByRole("combobox", { name: /Clínica o veterinario/ }).fill("Clínica Patitas");
  await corregir.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(ventana.locator("[data-toast]")).toHaveText(/Corrección guardada/);
  await expect(ventana.getByText("Clínica Patitas")).toBeVisible();
  // Igual que arriba: primero se llega al botón, y luego se toca.
  await origen.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await origen.click();
  await expect(page.getByText(/Corregido 1 vez/)).toBeVisible();

  // Comprobante: se suelta y queda en ese registro.
  const buffer = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#5b3fc4" } }).jpeg().toBuffer();
  await ventana.getByRole("button", { name: "Adjuntar" }).click();
  const adjuntar = page.getByRole("dialog", { name: "Adjuntar documento" });
  await adjuntar.getByTestId("document-files").setInputFiles({ name: "comprobante.jpg", mimeType: "image/jpeg", buffer });
  await expect(adjuntar.getByRole("button", { name: "Hoja 1" })).toBeEnabled();
  await parte(adjuntar, "¿Qué es?");
  await expect(adjuntar.getByRole("radio", { name: "Cartilla" })).toHaveCount(0);
  await adjuntar.getByRole("button", { name: "Ponerle nombre" }).click();
  await adjuntar.getByLabel(/^Nombre/).fill("Certificado de rabia");
  await expect(adjuntar.getByRole("button", { name: "Guardar documento" })).toBeEnabled();
  await sinViolaciones(page);
  await adjuntar.getByRole("button", { name: "Guardar documento" }).click();
  await expect(ventana.locator("[data-toast]")).toHaveText(/Documento guardado\./);
  await expect(ventana.getByRole("button", { name: /Certificado de rabia/ })).toBeVisible();
  await sinViolaciones(page);

  // Anular: pide el motivo y la ventana lo dice; ya no se puede corregir.
  await ventana.getByRole("button", { name: "Anular" }).click();
  const motivo = page.getByRole("dialog", { name: "¿Anular esta vacuna?" });
  // Arrepentirse cierra solo el motivo.
  await motivo.getByRole("button", { name: "No anular" }).click();
  await expect(motivo).toBeHidden();
  await expect(ventana).toBeVisible();
  await ventana.getByRole("button", { name: "Anular" }).click();
  await motivo.getByRole("button", { name: "Anular registro" }).click();
  await expect(motivo.getByText("Elige un motivo.").first()).toBeVisible();
  await motivo.getByRole("radio", { name: "Lo registré por error" }).check();
  await motivo.getByRole("button", { name: "Anular registro" }).click();
  await expect(motivo).toBeHidden();
  await expect(ventana.getByText(/Lo registré por error\. Anulado el/)).toBeVisible();
  await expect(ventana.getByRole("button", { name: "Corregir" })).toHaveCount(0);
  await expect(ventana.getByRole("button", { name: /Adjuntar/ })).toHaveCount(0);
  await sinViolaciones(page);

  await page.keyboard.press("Escape");
  await expect(ventana).toBeHidden();
  expect(page.url()).toBe(perfil);
  await expect(page.getByRole("link", { name: /Rabia.*Anulado.*Con documento/ })).toBeVisible();
});

test("peso desde su pantalla y nota desde el Resumen; en el teléfono, la misma ventana", async ({ page }) => {
  const { id, registrar } = await preparar(page, "detalle-peso");
  await registrar("weight", "2026-06-10", undefined, { value: 12, unit: "kg", method: "scale" });
  await registrar("note", "2026-07-01", "Comió menos.");

  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: /Última nota/ }).click();
  await expect(page.getByRole("dialog", { name: /^Nota/ }).getByText("Comió menos.")).toBeVisible();

  await page.goto(`/mis-mascotas/${id}/peso`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("table").getByRole("link").click();
  await page.getByRole("dialog", { name: "Peso 12 kg" }).getByRole("button", { name: "Corregir" }).click();
  await page.getByRole("dialog", { name: "Corregir 12 kg" }).getByRole("textbox", { name: "Peso", exact: true }).fill("12.4");
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await page.getByRole("dialog", { name: "Peso 12.4 kg" }).getByRole("button", { name: /De dónde viene/ }).click();
  await expect(page.getByText(/Corregido 1 vez/)).toBeVisible();
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(page.getByRole("cell", { name: "12.4 kg" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("table").getByRole("link").click();
  await expect(page.getByRole("dialog", { name: "Peso 12.4 kg" })).toBeVisible();
});
