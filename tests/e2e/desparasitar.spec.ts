import { expect, type Page, test } from "@playwright/test";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { fechaEnFrase, parte, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Desparasitar: lombrices, pulgas y garrapatas y gusano del corazón, contra
 * Supabase LOCAL. Las fechas de cada especie van en desparasitar-reglas.spec.ts.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

const ZONA = "America/Mazatlan";
test.use({ timezoneId: ZONA });

const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
/** El 1 de hace o dentro de unos meses. */
const mes = (meses: number) => {
  const [anio, este] = hoy.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(anio, este - 1 + meses, 1)).toISOString().slice(0, 10);
};
const texto = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(/\./g, "");

async function mascota(page: Page, prefijo: string, especie: string) {
  await crearCuentaConfirmada(page, correoDePrueba(prefijo));
  return registrarMascota(page, { nombre: "Zeus", especie });
}

const para = async (page: Page, ...cosas: string[]) => {
  await parte(page, "¿Para qué sirve? Marca todo lo que diga la caja");
  for (const cosa of cosas) await page.getByRole("checkbox", { name: cosa }).check();
  await page.getByRole("button", { name: "Listo", exact: true }).click();
};
const guardar = (page: Page) => page.getByRole("button", { name: "Guardar", exact: true }).click();

test("se registra una pastilla para todo: cada cosa con su fecha, en el perfil y en el registro", async ({ page }) => {
  const id = await mascota(page, "desparasitar", "Perro");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByRole("heading", { name: "Protección" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Gusano del corazón.*próxima cita/ })).toBeVisible();

  await page.goto(`/mis-mascotas/${id}/registrar/desparasitar`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Desparasitar a Zeus");
  // Sin decir para qué no se guarda.
  await guardar(page);
  await expect(page.getByText("Marca para qué sirve.")).toBeVisible();
  await para(page, "Lombrices", "Pulgas y garrapatas");
  await page.getByRole("radio", { name: "12 semanas" }).check();
  await fechaEnFrase(page, "¿Qué día se lo diste?", mes(0));
  await expect(page.locator('input[name="next_worms"]')).toHaveValue(mes(3));
  await expect(page.locator('input[name="suggested_worms"]')).toHaveValue("on");
  await expect(page.getByRole("link", { name: /ESCCAP 2026/ })).toHaveAttribute("href", /esccap\.org/);
  await sinViolaciones(page);

  // La fecha del veterinario manda, y se conserva aunque cambie lo demás.
  await page.getByRole("button", { name: "Cambiar la fecha: Lombrices" }).click();
  await page.getByRole("combobox", { name: /^Próxima fecha/ }).click();
  await page.getByRole("dialog", { name: "Elegir fecha" }).getByRole("button", { name: /^Mes siguiente/ }).click();
  await page.getByRole("dialog", { name: "Elegir fecha" }).getByRole("button", { name: /^15 de/ }).first().click();
  const propia = await page.locator('input[name="next_worms"]').inputValue();
  expect(propia).toMatch(/-15$/);
  await parte(page, "¿Cuánto protege? Viene en la caja");
  await page.getByRole("radio", { name: "1 mes", exact: true }).check();
  await expect(page.locator('input[name="next_worms"]')).toHaveValue(propia);
  await expect(page.locator('input[name="suggested_worms"]')).toHaveCount(0);
  await expect(page.locator('input[name="next_fleas_ticks"]')).toHaveValue(mes(1));
  await page.getByRole("button", { name: "Agregar el producto" }).click();
  await page.getByLabel(/Nombre del producto/).fill("Producto de prueba");
  await guardar(page);

  await expect(page.locator("[data-toast]")).toContainText("Guardado.");
  await expect(page.getByRole("region", { name: "Lo que sigue" })).toContainText(/Pulgas y garrapatas/);
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await expect(page.getByRole("link", { name: /Lombrices.*La última/ })).toBeVisible();
  await sinViolaciones(page);
  await page.goto(`/mis-mascotas/${id}/registrar/desparasitar`);
  await page.goto(`/mis-mascotas/${id}?vista=salud`);
  await page.getByRole("link", { name: /Lombrices.*La última/ }).click();
  await expect(page.getByText("Pastilla, Producto de prueba").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(`Próxima: ${texto(propia)}`).filter({ visible: true }).first()).toBeVisible();

  // También va en la ficha para el veterinario, y se puede quitar.
  await page.goto(`/mis-mascotas/${id}/ficha`);
  await expect(page.getByRole("switch", { name: "Desparasitación" })).toBeChecked();
});

test("cuando ya le tocaba: «Ya se lo di» lo registra hoy, da la próxima y se puede deshacer", async ({ page }) => {
  const id = await mascota(page, "desparasitar-otra-vez", "Perro");
  await page.goto(`/mis-mascotas/${id}/registrar/desparasitar`);
  await para(page, "Lombrices", "Pulgas y garrapatas");
  await page.getByRole("radio", { name: "1 mes", exact: true }).check();
  await fechaEnFrase(page, "¿Qué día se lo diste?", mes(-4));
  await expect(page.getByText("Lombrices, ya le tocaba")).toBeVisible();
  await guardar(page);
  await expect(page.locator("[data-toast]")).toContainText("Guardado.");

  await page.goto("/");
  const sigue = page.getByRole("region", { name: "Lo que sigue" });
  await expect(sigue).toContainText(/Pulgas y garrapatas/);
  await sigue.getByRole("button", { name: "Ya se lo di" }).click();
  await expect(page.locator("[data-toast]")).toContainText("Listo. La próxima:");
  await expect(sigue).not.toContainText("Ya es hora");
  await page.locator("[data-toast]").getByRole("button", { name: "Deshacer" }).click();
  await expect(sigue.getByRole("button", { name: "Ya se lo di" })).toBeVisible();

  // En la Agenda, las dos con su propio aviso; se quita una sin tocar la otra.
  await page.goto("/agenda");
  const lombrices = page.getByRole("button", { name: /^Lombrices .*Desparasitación · Zeus/ });
  await expect(lombrices).toBeVisible();
  await expect(sigue).toContainText("Pulgas y garrapatas");
  await sinViolaciones(page);
  await lombrices.click();
  const opciones = page.getByRole("dialog");
  await expect(opciones.getByRole("button", { name: "Ya se lo di" })).toBeVisible();
  await expect(opciones.getByRole("link", { name: "Le di otra cosa" })).toBeVisible();
  await opciones.getByRole("button", { name: "Archivar" }).click();
  await expect(lombrices).toBeHidden();
  await expect(sigue).toContainText("Pulgas y garrapatas");
  // Se guardó en el servidor, y solo el de lombrices.
  await page.reload();
  await expect(sigue).toContainText("Pulgas y garrapatas");
  await expect(lombrices).toBeHidden();
  // La Agenda también lo marca de un toque, y queda en «Hechos».
  await sigue.getByRole("button", { name: "Ya se lo di" }).click();
  await expect(page.locator("[data-toast]")).toContainText("Listo. La próxima:");
  await page.getByRole("button", { name: "Hechos" }).click();
  await expect(page.getByRole("button", { name: /^Lombrices, pulgas y garrapatas/ }).first()).toBeVisible();
});

test("gato: avisa de la permetrina; conejo: sin fecha y con el porqué", async ({ page }) => {
  const gato = await mascota(page, "desparasitar-gato", "Gato");
  await page.goto(`/mis-mascotas/${gato}/registrar/desparasitar`);
  await para(page, "Pulgas y garrapatas");
  await expect(page.getByText(/la permetrina puede matar a un gato/)).toBeVisible();
  await expect(page.getByRole("link", { name: /ANSES/ })).toHaveAttribute("href", /anses\.fr/);
  // Un collar dura mucho más que lo demás.
  await parte(page, "¿Qué fue?");
  await page.getByRole("radio", { name: "Collar" }).check();
  await expect(page.getByRole("button", { name: /^¿Cuánto protege\?.*8 meses/ })).toBeVisible();
  await expect(page.locator('input[name="next_fleas_ticks"]')).not.toHaveValue("");

  const conejo = await registrarMascota(page, { nombre: "Copo", especie: "Conejo" });
  await page.goto(`/mis-mascotas/${conejo}/registrar/desparasitar`);
  await para(page, "Lombrices");
  await expect(page.getByText("No se hace por costumbre")).toBeVisible();
  await expect(page.locator('input[name="next_worms"]')).toHaveValue("");
  await guardar(page);
  await expect(page.locator("[data-toast]")).toContainText("Guardado.");
});
