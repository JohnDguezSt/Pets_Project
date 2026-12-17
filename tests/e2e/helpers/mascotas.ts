import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Un solo aspecto (sin tema claro/oscuro): basta con revisar una vez. */
export async function sinViolaciones(page: Page) {
  // Next transmite el <title> después del contenido: se espera a que llegue para no revisar una página a medias.
  await expect(page).toHaveTitle(/\S/);
  // Lo que llega del servidor entra con un fundido corto: a media animación los colores aún no son los finales.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  );
  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

export type Alta = {
  nombre: string;
  /** Botón rápido de especie («Gato», «Perro»…). */
  especie: string;
  /** Paso 2: rellena el nacimiento; sin él se omite el paso. */
  nacimiento?: (page: Page) => Promise<void>;
  /** Paso 3: sexo y esterilización. */
  datos?: (page: Page) => Promise<void>;
};

/** Recorre «Registrar mascota» por pasos hasta guardar (paso 3). Devuelve el identificador. */
export async function registrarMascota(page: Page, alta: Alta): Promise<string> {
  await page.goto("/mis-mascotas/nueva");
  await page.getByRole("button", { name: "Empezar" }).click();
  await page.getByLabel("Nombre").filter({ visible: true }).fill(alta.nombre);
  await page.getByRole("radio", { name: alta.especie, exact: true }).check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Paso 2 de 4").filter({ visible: true })).toBeVisible();
  if (alta.nacimiento) {
    await alta.nacimiento(page);
    await page.getByRole("button", { name: "Continuar" }).click();
  } else {
    await page.getByRole("button", { name: "Omitir este paso" }).click();
  }
  await expect(page.getByText("Paso 3 de 4").filter({ visible: true })).toBeVisible();
  if (alta.datos) await alta.datos(page);
  await page.getByRole("button", { name: "Guardar y seguir" }).click();
  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}\/foto\?alta=1$/);
  return new URL(page.url()).pathname.split("/")[2]!;
}
