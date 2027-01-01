import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { fechaEnFrase, parte, proximaFecha, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/* Registrar en una ventana sobre el perfil (escritorio), contra Supabase LOCAL. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "La ventana es solo de escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

/** La misma ventana: al elegir qué registrar cambia de título. */
const ventana = (page: Page) => page.getByRole("dialog", { name: /^(¿Qué quieres registrar\?|(Vacuna|Peso|Documento) de Nala)$/ });
const elegirOtra = (page: Page, cual: string) =>
  ventana(page)
    .getByRole("button", { name: "Elegir otra acción" })
    .click()
    .then(() => ventana(page).getByRole("button", { name: cual, exact: true }).or(ventana(page).getByRole("link", { name: cual, exact: true })).click());
const abrir = async (page: Page) => {
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Vacuna", exact: true }).click();
};

/** Nada flota: el corte recto del personaje y la base del objeto quedan tapados por la hoja o fuera de la ventana. */
async function apoyados(page: Page, titulo: string) {
  const cortes = await page.getByRole("dialog", { name: titulo }).evaluate((dialogo) => {
    const paisaje = dialogo.querySelector<HTMLElement>('[class*="scene"]')!;
    const hoja = dialogo.querySelector<HTMLElement>('[class*="body"]')!.getBoundingClientRect();
    const lado = paisaje.getBoundingClientRect().right <= hoja.left + 1;
    const orilla = lado ? dialogo.getBoundingClientRect().bottom : hoja.top;
    return [...paisaje.querySelectorAll("img")]
      .filter((img) => /personajes|iconos-3d/.test(img.currentSrc || img.src))
      .map((img) => {
        const caja = img.getBoundingClientRect();
        return caja.bottom - (/personajes/.test(img.currentSrc || img.src) ? caja.width * 0.119 : 0) - orilla;
      });
  });
  expect(cortes.length).toBeGreaterThan(0);
  for (const corte of cortes) expect(corte).toBeGreaterThanOrEqual(-1);
}

async function perfil(page: Page, prefijo: string) {
  await crearCuentaConfirmada(page, correoDePrueba(prefijo));
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  return id;
}

test("vacuna, peso y diario se registran sin salir del perfil", async ({ page }) => {
  const id = await perfil(page, "ventana");
  await abrir(page);
  await sinViolaciones(page);
  await apoyados(page, "Vacuna de Nala");

  // El servidor marca lo que falta y conserva lo escrito.
  await parte(ventana(page), "Clínica o veterinario");
  const clinica = ventana(page).getByRole("combobox", { name: "Clínica o veterinario" });
  await clinica.fill("Clínica Patitas");
  await ventana(page).getByRole("button", { name: "Guardar vacuna" }).click();
  const nombre = ventana(page).getByRole("combobox", { name: "Vacuna" });
  await expect(nombre).toBeFocused();
  await expect(ventana(page).getByRole("button", { name: "Clínica o veterinario: Clínica Patitas" })).toBeVisible();
  await nombre.fill("rab");
  await page.getByRole("option", { name: "Rabia" }).click();
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", "2026-03-12");
  await proximaFecha(page, "2027-03-12");

  // Elegir otra acción no borra lo escrito, y al cerrar sin querer se pregunta.
  await elegirOtra(page, "Peso");
  await expect(ventana(page).getByRole("button", { name: "Guardar peso" })).toBeVisible();
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: "¿Salir sin guardar?" }).getByRole("button", { name: "Seguir editando" }).click();
  await elegirOtra(page, "Vacuna");
  await parte(ventana(page), "¿Cuál le pusieron?");
  await expect(nombre).toHaveValue("Rabia");
  await ventana(page).getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(page.locator("[data-toast]").filter({ hasText: "Vacuna guardada." })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}$`));
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText("Rabia");

  // Las invitaciones del Resumen abren la misma ventana.
  await page.getByRole("link", { name: /Su peso.*Agregar/ }).click();
  await ventana(page).getByRole("textbox", { name: "Peso", exact: true }).fill("12.1");
  await ventana(page).getByRole("button", { name: "Guardar peso" }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Peso guardado." })).toBeVisible();
  await expect(ventana(page)).toBeHidden();

  // Después de guardar empieza vacía, y recuerda el peso anterior.
  await abrir(page);
  await parte(ventana(page), "¿Cuál le pusieron?");
  await expect(nombre).toHaveValue("");
  await elegirOtra(page, "Peso");
  await expect(ventana(page).getByText(/^El anterior, el /)).toBeVisible();
  await expect(ventana(page).getByText("12.1").first()).toBeVisible();
  await ventana(page).getByRole("button", { name: "Cerrar" }).click();
  await expect(ventana(page)).toBeHidden();

  // El diario abre su propia ventana.
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await expect(ventana(page).getByRole("link", { name: "Nota", exact: true })).toHaveCount(0);
  await ventana(page).getByRole("link", { name: "Diario", exact: true }).click();
  const diario = page.getByRole("dialog", { name: /^¿Cómo está / });
  await expect(diario).toBeVisible();
  await expect(ventana(page)).toBeHidden();
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(diario).toBeHidden();

  // El tratamiento también se registra aquí, sin salir del perfil.
  await page.getByRole("button", { name: "Registrar un cuidado" }).click();
  await ventana(page).getByRole("link", { name: "Tratamiento" }).click();
  const tratamiento = page.getByRole("dialog", { name: /^Tratamiento de / });
  await expect(tratamiento.getByLabel("¿Cómo se llama?")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${id}$`));
  await page.keyboard.press("Escape");
  await expect(tratamiento).toBeHidden();
});

test("documento: se sueltan o eligen las hojas y queda en su pestaña", async ({ page }) => {
  const id = await perfil(page, "ventana-documento");
  await page.getByRole("tab", { name: "Documentos" }).click();
  await page.getByRole("button", { name: "Agregar documento" }).click();
  // Primero las hojas: lo demás aparece con ellas.
  await expect(ventana(page).getByRole("button", { name: "Guardar documento" })).toHaveCount(0);
  await sinViolaciones(page);

  const buffer = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#5b3fc4" } }).jpeg().toBuffer();
  const datos = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "receta.jpg", { type: "image/jpeg" }));
    return data;
  }, [...buffer]);
  await ventana(page).getByRole("button", { name: /Arrastra aquí/ }).dispatchEvent("drop", { dataTransfer: datos });
  await expect(ventana(page).getByRole("button", { name: "Hoja 1" })).toBeEnabled();
  await sinViolaciones(page);
  await parte(ventana(page), "¿Qué es?");
  await ventana(page).getByRole("radio", { name: "Receta" }).check();
  await ventana(page).getByRole("button", { name: "Ponerle nombre" }).click();
  await ventana(page).getByLabel(/^Nombre/).fill("Receta de Nala");
  await ventana(page).getByRole("button", { name: "Guardar documento" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`${id}\\?vista=documentos&documento=`));
  await expect(page.locator("[data-toast]").filter({ hasText: "Documento guardado." })).toBeVisible();
  await expect(page.getByRole("button", { name: /Receta de Nala/ })).toBeVisible();
});

test("en el teléfono abre la misma ventana, desde abajo", async ({ page }) => {
  await perfil(page, "ventana-telefono");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Registro rápido" }).click();
  await page.getByRole("dialog", { name: "¿Qué quieres registrar?" }).getByRole("link", { name: "Peso" }).click();
  await expect(ventana(page).getByRole("button", { name: "Guardar peso" })).toBeVisible();
  await expect.poll(async () => {
    const caja = (await page.getByRole("dialog", { name: "Peso de Nala" }).boundingBox())!;
    return Math.round(caja.y + caja.height);
  }).toBe(844);
  await apoyados(page, "Peso de Nala");
  await sinViolaciones(page);
});
